import { useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import AssessmentScreen from "./components/AssessmentScreen";
import LearningPlanView from "./components/LearningPlanView";
import {
  AppShell,
  LoadingOverlay,
  Sidebar,
  ToastNotice,
  Topbar,
} from "./components/Layout";
import ResultsDashboard from "./components/ResultsDashboard";
import SkillsPanel from "./components/SkillsPanel";
import UploadScreen from "./components/UploadScreen";
import { parseFileToText } from "./lib/pdf";
import { callOpenAI, callOpenAIJson } from "./lib/openai";
import { DEFAULT_PLATFORM_ID, PLATFORM_OPTIONS, getPlatformOption } from "./lib/platforms";
import {
  buildInterviewerSystemPrompt,
  buildEvaluatorSystemPrompt,
  buildEvaluatorUserMessage,
  buildCandidateClaimsPayload,
  buildGapAnalysisPayload,
  buildGapTableRows,
  buildLearningPlanPayload,
  buildRequiredSkillsPayload,
  buildSelfRatingPrompt,
  extractAssessmentCompletion,
  mergeSkillMatrix,
  normalizeExtractionResponse,
  normalizeGapAnalysisResponse,
  normalizeLearningPlan,
  parseCandidateName,
  parseConfidenceRating,
  parseRoleTitle,
  prioritySort,
} from "./lib/skillProbe";
import {
  SkillSession,
  createAsyncSlice,
  createAssessmentState,
  createDocumentState,
  createGapAnalysisState,
} from "./lib/session";
import { SkillMatrix } from "./lib/SkillMatrix";
import { PlatformProfile } from "./lib/PlatformProfile";
import { TextSanitizer } from "./lib/security";
import { asStringArray } from "./lib/utils";
import { useMotionPreference } from "./lib/motion-context.js";
import { WILL_CHANGE, getStepTransition } from "./lib/motion.js";

const STEP_LABELS = [
  ["setup", "Setup"],
  ["skills", "Skills"],
  ["assessment", "Assessment"],
  ["gap", "Gap Analysis"],
  ["plan", "Learning Plan"],
];

const STEP_INDEX = Object.fromEntries(
  STEP_LABELS.map(([id], index) => [id, index]),
);

function App() {
  const { reduced } = useMotionPreference();
  const [platformId, setPlatformId] = useState(DEFAULT_PLATFORM_ID);
  // Platform profiles stored as plain objects so React state stays serialisable.
  // PlatformProfile instances are constructed on-demand from these objects.
  const [platformProfiles, setPlatformProfiles] = useState(() =>
    Object.fromEntries(
      PLATFORM_OPTIONS.map((opt) => [
        opt.id,
        { apiKey: '', endpoint: opt.endpoint, model: opt.defaultModel },
      ])
    )
  );
  const [documents, setDocuments] = useState({
    jobDescription: createDocumentState("Job Description"),
    resume: createDocumentState("Resume"),
  });
  const [currentStep, setCurrentStep] = useState("setup");
  const [stepDirection, setStepDirection] = useState(1);
  const [extraction, setExtraction] = useState({
    status: "idle",
    error: null,
    requiredSkills: [],
    candidateClaims: [],
  });
  const [skills, setSkills] = useState([]);
  const [assessment, setAssessment] = useState(createAssessmentState());
  const [gapAnalysis, setGapAnalysis] = useState(createGapAnalysisState());
  const [learningPlan, setLearningPlan] = useState(createAsyncSlice());
  const [composer, setComposer] = useState("");
  const [loadingMessage, setLoadingMessage] = useState("");
  const [toast, setToast] = useState(null);
  const [validationError, setValidationError] = useState("");
  const [allSkippedWarning, setAllSkippedWarning] = useState("");
  const [planFilter, setPlanFilter] = useState("all");
  const [exportingPlan, setExportingPlan] = useState(false);
  const retryActionRef = useRef(null);
  const platformIdRef = useRef(platformId);
  const platformProfilesRef = useRef(platformProfiles);
  const documentsRef = useRef(documents);
  const currentStepRef = useRef(currentStep);
  const skillsRef = useRef(skills);

  const candidateName = useMemo(
    () => parseCandidateName(documents.resume.text),
    [documents.resume.text],
  );
  const roleBadge = useMemo(
    () => parseRoleTitle(documents.jobDescription.text),
    [documents.jobDescription.text],
  );
  const selectedPlatform = useMemo(
    () => getPlatformOption(platformId),
    [platformId],
  );
  const activePlatformId = selectedPlatform.id;
  const activePlatformProfile = platformProfiles[activePlatformId] || {
    apiKey: "",
    endpoint: selectedPlatform.endpoint,
    model: selectedPlatform.defaultModel,
  };

  platformIdRef.current = activePlatformId;
  platformProfilesRef.current = platformProfiles;
  documentsRef.current = documents;
  currentStepRef.current = currentStep;
  skillsRef.current = skills;

  const totalSkills = new SkillMatrix(skills).getAssessable().length;
  const assessedCount = new SkillMatrix(skills).countAssessed();
  const currentSkill =
    skills.find((skill) => skill.id === assessment.currentSkillId) || null;
  const currentSession = currentSkill
    ? assessment.sessions[currentSkill.id] || null
    : null;

  const stepState = useMemo(
    () =>
      buildStepState({
        currentStep,
        extraction,
        assessment,
        gapAnalysis,
        learningPlan,
      }),
    [assessment, currentStep, extraction, gapAnalysis, learningPlan],
  );

  /**
   * Builds the request config for the currently active platform.
   * Uses PlatformProfile to encapsulate validation + sanitisation.
   */
  function getCurrentPlatformRequestConfig() {
    const plain = platformProfilesRef.current[platformIdRef.current] ?? {}
    const profile = PlatformProfile.fromPlainObject(platformIdRef.current, plain)
    return profile.toRequestConfig()
  }

  function navigateToStep(nextStep) {
    const previousStep = currentStepRef.current;

    if (previousStep === nextStep) {
      return;
    }

    const previousIndex = STEP_INDEX[previousStep] ?? 0;
    const nextIndex = STEP_INDEX[nextStep] ?? previousIndex;

    setStepDirection(nextIndex >= previousIndex ? 1 : -1);
    currentStepRef.current = nextStep;
    setCurrentStep(nextStep);
  }

  async function handleDocumentFile(docKey, file) {
    clearDerivedState();
    clearToast();

    updateDocument(docKey, {
      status: "loading",
      error: null,
      fileName: file.name,
      source: "upload",
    });

    try {
      const text = await parseFileToText(file);
      updateDocument(docKey, {
        text,
        fileName: file.name,
        source: "upload",
        status: text.trim() ? "ready" : "idle",
        error: null,
      });
    } catch (error) {
      updateDocument(docKey, {
        status: "error",
        error:
          error instanceof Error
            ? error.message
            : "The file could not be parsed.",
        fileName: file.name,
        source: "upload",
      });
    }
  }

  function handleDocumentText(docKey, text) {
    clearDerivedState();
    clearToast();

    updateDocument(docKey, {
      text,
      fileName: "",
      source: "paste",
      status: text.trim() ? "ready" : "idle",
      error: null,
    });
  }

  async function handleExtractSkills() {
    const requestConfig = getCurrentPlatformRequestConfig();
    const currentDocuments = documentsRef.current;

    clearToast();
    setValidationError("");
    setAllSkippedWarning("");

    if (!requestConfig.apiKey) {
      setExtraction((current) => ({
        ...current,
        status: "error",
        error: null,
      }));
      showToast({
        title: "API key required",
        message: `Please enter your ${requestConfig.platform.keyLabel} before extracting skills.`,
        tone: "error",
      });
      return;
    }

    if (!requestConfig.model) {
      setExtraction((current) => ({
        ...current,
        status: "error",
        error: null,
      }));
      showToast({
        title: "Model required",
        message: `Please enter a model for ${requestConfig.platform.label} before extracting skills.`,
        tone: "error",
      });
      return;
    }

    if (!requestConfig.endpoint) {
      setExtraction((current) => ({
        ...current,
        status: "error",
        error: null,
      }));
      showToast({
        title: "Endpoint required",
        message:
          "Please enter a Chat Completions endpoint for the selected platform before extracting skills.",
        tone: "error",
      });
      return;
    }

    setExtraction((current) => ({
      ...current,
      status: "loading",
      error: null,
    }));
    setLoadingMessage("Extracting required skills and resume claims...");

    try {
      const requiredSkillsPayload = buildRequiredSkillsPayload(
        currentDocuments.jobDescription.text,
      );
      const candidateClaimsPayload = buildCandidateClaimsPayload(
        currentDocuments.resume.text,
      );

      const [requiredSkillsResponse, candidateClaimsResponse] =
        await Promise.all([
          callOpenAIJson({
            apiKey: requestConfig.apiKey,
            systemPrompt: requiredSkillsPayload.systemPrompt,
            jsonSchema: requiredSkillsPayload.jsonSchema,
            messages: [
              { role: "user", content: requiredSkillsPayload.userMessage },
            ],
            model: requestConfig.model,
            maxTokens: 3200,
            temperature: 0.2,
            endpoint: requestConfig.endpoint,
            providerLabel: requestConfig.platform.label,
          }),
          callOpenAIJson({
            apiKey: requestConfig.apiKey,
            systemPrompt: candidateClaimsPayload.systemPrompt,
            jsonSchema: candidateClaimsPayload.jsonSchema,
            messages: [
              { role: "user", content: candidateClaimsPayload.userMessage },
            ],
            model: requestConfig.model,
            maxTokens: 3200,
            temperature: 0.2,
            endpoint: requestConfig.endpoint,
            providerLabel: requestConfig.platform.label,
          }),
        ]);
      const normalizedResponse = normalizeExtractionResponse({
        required_skills: requiredSkillsResponse?.required_skills,
        candidate_claims: candidateClaimsResponse?.candidate_claims,
      });

      const skillMatrix = mergeSkillMatrix(
        normalizedResponse.required_skills,
        normalizedResponse.candidate_claims,
      ).sort(prioritySort);

      setExtraction({
        status: "success",
        error: null,
        requiredSkills: normalizedResponse.required_skills,
        candidateClaims: normalizedResponse.candidate_claims,
      });
      setSkills(skillMatrix);
      setAssessment(createAssessmentState());
      setGapAnalysis(createGapAnalysisState());
      setLearningPlan(createAsyncSlice());
      navigateToStep("skills");
    } catch (error) {
      const rawMessage =
        error instanceof Error ? error.message : "Skill extraction failed.";
      // TextSanitizer.isInvalidApiKey and getErrorTitle centralise error classification.
      const message = TextSanitizer.isInvalidApiKey(rawMessage)
        ? `Invalid ${requestConfig.platform.keyLabel}. Check the key and try again.`
        : TextSanitizer.redactSecrets(rawMessage);

      setExtraction((current) => ({
        ...current,
        status: "error",
        error: null,
      }));
      navigateToStep("setup");
      showToast({
        title: TextSanitizer.getErrorTitle(message),
        message,
        retryable: true,
        retryAction: handleExtractSkills,
        tone: "error",
      });
    } finally {
      setLoadingMessage("");
    }
  }

  function handleStartAssessment() {
    // Use SkillMatrix to derive the ordered assessable queue.
    const matrix = new SkillMatrix(skills)
    const orderedSkills = matrix.getAssessable().sort(prioritySort);
    const hasCritical = orderedSkills.some((s) => s.priority === "critical");

    if (!orderedSkills.length || !hasCritical) return;

    clearToast();
    setValidationError("");
    setAllSkippedWarning("");
    setComposer("");

    const firstSkill = orderedSkills[0];
    const firstSession = SkillSession.create(buildSelfRatingPrompt(firstSkill.skill));

    setAssessment({
      queue:             orderedSkills.map((s) => s.id),
      currentSkillId:   firstSkill.id,
      currentSkillIndex: 0,
      sessions:         { [firstSkill.id]: firstSession },
      loading:          false,
      error:            null,
    });

    // SkillMatrix.resetForAssessment + activateSkill replaces the manual map.
    setSkills(matrix.resetForAssessment().activateSkill(firstSkill.id).toArray());
    navigateToStep("assessment");
  }

  async function handleSendAnswer(eventOrText) {
    if (eventOrText && eventOrText.preventDefault) eventOrText.preventDefault();

    const answer =
      typeof eventOrText === "string" ? eventOrText.trim() : composer.trim();

    if (!currentSkill || !answer || assessment.loading) return;

    const baseSession =
      currentSession ?? SkillSession.create(buildSelfRatingPrompt(currentSkill.skill));
    const currentQueue = assessment.queue;
    const currentIndex = assessment.currentSkillIndex;

    clearToast();
    setValidationError("");
    setComposer("");

    if (baseSession.selfRating === null) {
      const parsedRating = parseConfidenceRating(answer);

      if (parsedRating === null) {
        setValidationError(
          "Reply with a number from 1 to 10 so the interview can calibrate the rest of the questions.",
        );
        setComposer(answer);
        return;
      }

      // SkillSession.withSelfRating encapsulates the rating message construction.
      const ratingContent =
        `The candidate rated their confidence as ${parsedRating}/10. ` +
        "Ask the next single question now, starting with Bloom level 1 recall.";
      const updatedSession = SkillSession.withSelfRating(baseSession, parsedRating, ratingContent);

      setAssessment((current) => ({
        ...current,
        sessions: { ...current.sessions, [currentSkill.id]: updatedSession },
      }));

      await requestAssessmentTurn(currentSkill, updatedSession, skillsRef.current, currentQueue, currentIndex);
      return;
    }

    // SkillSession.withUserAnswer encapsulates adding answer to both message lists.
    const updatedSession = SkillSession.withUserAnswer(baseSession, answer);

    setAssessment((current) => ({
      ...current,
      sessions: { ...current.sessions, [currentSkill.id]: updatedSession },
    }));

    await requestAssessmentTurn(currentSkill, updatedSession, skillsRef.current, currentQueue, currentIndex);
  }

  async function handleSkipSkill() {
    if (!currentSkill) return;

    clearToast();
    setValidationError("");

    const activeSession =
      currentSession ?? SkillSession.create(buildSelfRatingPrompt(currentSkill.skill));

    // SkillSession.skip encapsulates the complete+skipped flag + summary message.
    const skippedSession = SkillSession.skip(activeSession, currentSkill.skill);
    // SkillMatrix.markSkipped encapsulates all the skipped-skill field updates.
    const nextSkills = new SkillMatrix(skills)
      .markSkipped(currentSkill.id, activeSession.selfRating)
      .toArray();

    setSkills(nextSkills);
    setAssessment((current) => ({
      ...current,
      sessions: { ...current.sessions, [currentSkill.id]: skippedSession },
      currentSkillId: null,
    }));

    const nextSkillId = assessment.queue[assessment.currentSkillIndex + 1];
    const nextSkill = nextSkills.find((s) => s.id === nextSkillId);

    if (nextSkill) {
      activateSkill(nextSkill, assessment.currentSkillIndex + 1);
      return;
    }

    if (new SkillMatrix(nextSkills).allSkipped()) {
      setAllSkippedWarning(
        "All skills were skipped. Gap analysis may be thin unless you continue intentionally.",
      );
      navigateToStep("assessment");
      return;
    }

    await generateGapAnalysis(nextSkills);
  }

  async function handleContinueToGap() {
    setAllSkippedWarning("");
    await generateGapAnalysis(skills);
  }

  async function handleGenerateLearningPlan() {
    if (gapAnalysis.status !== "success") {
      return;
    }

    const requestConfig = getCurrentPlatformRequestConfig();

    clearToast();
    setLearningPlan({
      status: "loading",
      error: null,
      data: null,
    });
    navigateToStep("plan");
    setLoadingMessage("Generating your learning plan...");

    try {
      const payload = buildLearningPlanPayload(gapAnalysis.data, skills);
      const response = await callOpenAIJson({
        apiKey: requestConfig.apiKey,
        systemPrompt: payload.systemPrompt,
        jsonSchema: payload.jsonSchema,
        messages: [{ role: "user", content: payload.userMessage }],
        model: requestConfig.model,
        maxTokens: 2600,
        temperature: 0.25,
        endpoint: requestConfig.endpoint,
        providerLabel: requestConfig.platform.label,
      });

      setLearningPlan({
        status: "success",
        error: null,
        data: normalizeLearningPlan(response),
      });
      navigateToStep("plan");
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "Learning plan generation failed.";

      setLearningPlan({
        status: "error",
        error: message,
        data: null,
      });
      navigateToStep("plan");
      showToast({
        title: "Learning plan failed",
        message,
        retryable: true,
        retryAction: handleGenerateLearningPlan,
        tone: "error",
      });
    } finally {
      setLoadingMessage("");
    }
  }

  async function handleExportPlan() {
    if (!learningPlan.data) {
      return;
    }

    setExportingPlan(true);

    try {
      const pdfModule = await import("jspdf");
      const PdfConstructor = pdfModule.jsPDF || pdfModule.default;
      const pdf = new PdfConstructor({
        unit: "pt",
        format: "a4",
      });
      const pageWidth = pdf.internal.pageSize.getWidth();
      const pageHeight = pdf.internal.pageSize.getHeight();
      const margin = 40;
      const contentWidth = pageWidth - margin * 2;
      let y = margin;

      const addLines = (text, fontSize = 11, gap = 16, weight = "normal") => {
        pdf.setFont("helvetica", weight);
        pdf.setFontSize(fontSize);
        const lines = pdf.splitTextToSize(String(text), contentWidth);
        ensureSpace(lines.length * (fontSize + 2) + gap);
        pdf.text(lines, margin, y);
        y += lines.length * (fontSize + 2) + gap;
      };

      const ensureSpace = (neededHeight) => {
        if (y + neededHeight <= pageHeight - margin) {
          return;
        }

        pdf.addPage();
        y = margin;
      };

      addLines(`${candidateName} · ${roleBadge}`, 12, 12, "bold");
      addLines("SkillProbe Learning Plan", 22, 20, "bold");
      addLines(
        `Total estimated hours: ${learningPlan.data.total_estimated_hours}`,
        12,
        18,
      );

      learningPlan.data.plan.forEach((week) => {
        addLines(`Week ${week.week_range} · ${week.skill}`, 15, 10, "bold");
        addLines(`Goal: ${week.goal}`, 11, 10);

        week.resources.forEach((resource) => {
          addLines(
            `${resource.title} [${resource.estimated_hours} hrs]`,
            11,
            6,
            "bold",
          );
          addLines(`Type: ${resource.type} · Why: ${resource.why_this}`, 10, 8);
          addLines(`Resource: ${resource.url}`, 10, 10);
        });

        addLines(`Milestone: ${week.milestone}`, 11, 8);
        addLines(
          `Unlocks: ${week.connects_to.join(", ") || "Next practice block"}`,
          10,
          18,
        );
      });

      pdf.save("skillprobe-learning-plan.pdf");
    } finally {
      setExportingPlan(false);
    }
  }

  function handleStepClick(stepId) {
    const step = stepState.find((item) => item.id === stepId);

    if (!step || step.status === "locked") {
      return;
    }

    navigateToStep(stepId);
  }

  function clearDerivedState() {
    setExtraction({
      status: "idle",
      error: null,
      requiredSkills: [],
      candidateClaims: [],
    });
    setSkills([]);
    setAssessment(createAssessmentState());
    setGapAnalysis(createGapAnalysisState());
    setLearningPlan(createAsyncSlice());
    navigateToStep("setup");
    setComposer("");
    setValidationError("");
    setAllSkippedWarning("");
    setPlanFilter("all");
  }

  function updateDocument(docKey, nextValue) {
    setDocuments((current) => ({
      ...current,
      [docKey]: {
        ...current[docKey],
        ...nextValue,
      },
    }));
  }

  function updatePlatformProfile(targetPlatformId, nextValue) {
    const nextProfiles = {
      ...platformProfilesRef.current,
      [targetPlatformId]: {
        ...platformProfilesRef.current[targetPlatformId],
        ...nextValue,
      },
    };

    platformProfilesRef.current = nextProfiles;
    setPlatformProfiles(nextProfiles);
  }

  function handlePlatformChange(nextPlatformId) {
    clearToast();
    platformIdRef.current = nextPlatformId;
    setPlatformId(nextPlatformId);
  }

  function handlePlatformApiKeyChange(nextApiKey) {
    clearToast();
    updatePlatformProfile(platformIdRef.current, {
      apiKey: nextApiKey,
    });
  }

  function handlePlatformModelChange(nextModel) {
    clearToast();
    updatePlatformProfile(platformIdRef.current, {
      model: nextModel,
    });
  }

  function handlePlatformEndpointChange(nextEndpoint) {
    clearToast();
    updatePlatformProfile(platformIdRef.current, {
      endpoint: nextEndpoint,
    });
  }

  function clearToast() {
    retryActionRef.current = null;
    setToast(null);
  }

  function showToast({
    title,
    message,
    retryable = false,
    retryAction = null,
    tone = "default",
  }) {
    retryActionRef.current = retryAction;
    setToast({
      title,
      message,
      retryable,
      tone,
    });
  }

  async function retryToastAction() {
    const action = retryActionRef.current;

    clearToast();

    if (action) {
      await action();
    }
  }

  function activateSkill(nextSkill, index) {
    const session =
      assessment.sessions[nextSkill.id] ||
      SkillSession.create(buildSelfRatingPrompt(nextSkill.skill));

    setAssessment((current) => ({
      ...current,
      currentSkillId:    nextSkill.id,
      currentSkillIndex: index,
      loading: false,
      error:   null,
      sessions: {
        ...current.sessions,
        [nextSkill.id]: current.sessions[nextSkill.id] || session,
      },
    }));

    // SkillMatrix.activateSkill handles the in-progress / pending flip.
    setSkills((current) => new SkillMatrix(current).activateSkill(nextSkill.id).toArray());
    navigateToStep("assessment");
  }

  function handleSkillClick(skill) {
    if (skill.status !== "done" && skill.status !== "skipped") return;

    setAssessment((current) => ({
      ...current,
      currentSkillId: skill.id,
    }));
  }

  async function requestAssessmentTurn(
    skill,
    session,
    sourceSkills,
    queue,
    currentIndex,
  ) {
    const requestConfig = getCurrentPlatformRequestConfig();
    const shouldEvaluate = session.answerCount >= 5;

    setAssessment((current) => ({
      ...current,
      loading: true,
      error: null,
    }));
    setLoadingMessage("Analyzing your response...");

    try {
      const [interviewerText, evaluatorResult] = await Promise.all([
        // Interviewer Agent — asks the next question, never scores
        callOpenAI({
          apiKey: requestConfig.apiKey,
          systemPrompt: buildInterviewerSystemPrompt(skill, session),
          messages: session.aiMessages,
          model: requestConfig.model,
          maxTokens: 600,
          temperature: 0.4,
          endpoint: requestConfig.endpoint,
          providerLabel: requestConfig.platform.label,
        }),
        // Evaluator Agent — runs silently in parallel from answer 2 onwards
        shouldEvaluate
          ? callOpenAI({
              apiKey: requestConfig.apiKey,
              systemPrompt: buildEvaluatorSystemPrompt(skill),
              messages: [
                {
                  role: "user",
                  content: buildEvaluatorUserMessage(skill, session),
                },
              ],
              model: requestConfig.model,
              maxTokens: 500,
              temperature: 0.1,
              endpoint: requestConfig.endpoint,
              providerLabel: requestConfig.platform.label,
            }).then((text) => {
              try {
                return extractAssessmentCompletion(text);
              } catch {
                return null;
              }
            })
          : Promise.resolve(null),
      ]);

      const interviewComplete =
        interviewerText.includes("<<INTERVIEW_COMPLETE>>") ||
        session.questionCount >= 6;
      const evaluatorDone = evaluatorResult?.skill_complete === true;

      if (evaluatorDone || interviewComplete) {
        // Use evaluator's result, or fall back to a safe default if evaluator has no result yet
        const completion = evaluatorResult ?? {
          skill_complete: true,
          final_score: 0,
          demonstrated_level: "not assessed",
          flags: ["clear"],
          summary: `${skill.skill} assessment concluded without enough signal to score.`,
        };
        await handleAssessmentCompletion(
          skill,
          session,
          completion,
          sourceSkills,
          queue,
          currentIndex,
        );
      } else {
        // SkillSession.withQuestion encapsulates the question append to both message lists.
        const nextQuestion =
          interviewerText.trim() ||
          `Walk me through how you would apply ${skill.skill} in a real project.`;
        const nextSession = SkillSession.withQuestion(session, nextQuestion);

        setAssessment((current) => ({
          ...current,
          loading: false,
          sessions: { ...current.sessions, [skill.id]: nextSession },
        }));
      }
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "The assessment request failed.";

      setAssessment((current) => ({
        ...current,
        loading: false,
      }));
      showToast({
        title: "Assessment request failed",
        message,
        retryable: true,
        retryAction: () =>
          requestAssessmentTurn(
            skill,
            session,
            sourceSkills,
            queue,
            currentIndex,
          ),
        tone: "error",
      });
    } finally {
      setLoadingMessage("");
    }
  }

  async function handleAssessmentCompletion(
    skill, session, completion, sourceSkills, queue, currentIndex,
  ) {
    const finalScore  = Number(completion.final_score ?? 0);
    const summaryText = completion.summary?.trim()
      ? completion.summary.trim()
      : `${skill.skill} assessment completed.`;

    // SkillSession.complete encapsulates the summary message append.
    const completedSession = SkillSession.complete(session, summaryText);
    // SkillMatrix.markDone encapsulates all evaluated-skill field updates.
    const nextSkills = new SkillMatrix(sourceSkills)
      .markDone(skill.id, {
        finalScore,
        demonstratedLevel: completion.demonstrated_level || "working knowledge",
        selfRating:        session.selfRating,
        flags:             completion.flags,
        summary:           summaryText,
      })
      .toArray();

    setSkills(nextSkills);
    setAssessment((current) => ({
      ...current,
      loading:        false,
      currentSkillId: null,
      sessions: { ...current.sessions, [skill.id]: completedSession },
    }));

    const nextSkillId = queue[currentIndex + 1];
    const nextSkill   = nextSkills.find((item) => item.id === nextSkillId);

    if (nextSkill) {
      activateSkill(nextSkill, currentIndex + 1);
      return;
    }

    if (new SkillMatrix(nextSkills).allSkipped()) {
      setAllSkippedWarning(
        "All skills were skipped. Gap analysis may be thin unless you continue intentionally.",
      );
      navigateToStep("assessment");
      return;
    }

    await generateGapAnalysis(nextSkills);
  }

  async function generateGapAnalysis(sourceSkills = skills) {
    const requestConfig = getCurrentPlatformRequestConfig();

    clearToast();
    navigateToStep("gap");
    setGapAnalysis(createGapAnalysisState("loading"));
    setLoadingMessage("Analyzing skill gaps...");

    try {
      const payload = buildGapAnalysisPayload(
        sourceSkills,
        extraction.candidateClaims,
      );
      const response = await callOpenAIJson({
        apiKey: requestConfig.apiKey,
        systemPrompt: payload.systemPrompt,
        jsonSchema: payload.jsonSchema,
        messages: [{ role: "user", content: payload.userMessage }],
        model: requestConfig.model,
        maxTokens: 3200,
        temperature: 0.2,
        endpoint: requestConfig.endpoint,
        providerLabel: requestConfig.platform.label,
      });
      const normalizedResponse = normalizeGapAnalysisResponse(response);
      const rows = buildGapTableRows(sourceSkills, normalizedResponse);

      setGapAnalysis({
        status: "success",
        error: null,
        data: normalizedResponse,
        rows,
        strengths: asStringArray(normalizedResponse.strengths),
        quickWins: asStringArray(normalizedResponse.quick_wins),
        recommendedFocusOrder: asStringArray(
          normalizedResponse.recommended_focus_order,
        ),
      });
      navigateToStep("gap");
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Gap analysis failed.";

      setGapAnalysis({
        status: "error",
        error: message,
        data: null,
        rows: [],
        strengths: [],
        quickWins: [],
        recommendedFocusOrder: [],
      });
      navigateToStep("gap");
      showToast({
        title: "Gap analysis failed",
        message,
        retryable: true,
        retryAction: () => generateGapAnalysis(sourceSkills),
        tone: "error",
      });
    } finally {
      setLoadingMessage("");
    }
  }

  let content = null;

  if (currentStep === "setup") {
    content = (
      <UploadScreen
        platformOptions={PLATFORM_OPTIONS}
        selectedPlatformId={activePlatformId}
        selectedPlatform={selectedPlatform}
        platformProfile={activePlatformProfile}
        onPlatformChange={handlePlatformChange}
        onPlatformApiKeyChange={handlePlatformApiKeyChange}
        onPlatformModelChange={handlePlatformModelChange}
        onPlatformEndpointChange={handlePlatformEndpointChange}
        documents={documents}
        onDocumentText={handleDocumentText}
        onDocumentFile={handleDocumentFile}
        onExtractSkills={handleExtractSkills}
        extractionLoading={extraction.status === "loading"}
      />
    );
  } else if (currentStep === "skills") {
    content = (
      <SkillsPanel
        skills={skills}
        candidateClaims={extraction.candidateClaims}
        onStartAssessment={handleStartAssessment}
      />
    );
  } else if (currentStep === "assessment") {
    content = (
      <AssessmentScreen
        skills={skills}
        currentSkill={currentSkill}
        currentSession={currentSession}
        composer={composer}
        onComposerChange={setComposer}
        onSend={handleSendAnswer}
        onSkipSkill={handleSkipSkill}
        onSkillClick={handleSkillClick}
        loading={assessment.loading}
        validationError={validationError}
        allSkippedWarning={allSkippedWarning}
        onContinueToGap={handleContinueToGap}
      />
    );
  } else if (currentStep === "gap") {
    content = (
      <ResultsDashboard
        skills={skills}
        gapAnalysis={gapAnalysis}
        onGeneratePlan={handleGenerateLearningPlan}
        planDisabled={gapAnalysis.status !== "success"}
      />
    );
  } else if (currentStep === "plan") {
    content = (
      <LearningPlanView
        status={learningPlan.status}
        error={learningPlan.error}
        learningPlan={
          learningPlan.data || { total_estimated_hours: 0, plan: [] }
        }
        gapAnalysis={gapAnalysis}
        filter={planFilter}
        onFilterChange={setPlanFilter}
        onExport={handleExportPlan}
        exporting={exportingPlan}
      />
    );
  }

  return (
    <AppShell
      topbar={
        <Topbar
          assessedCount={assessedCount}
          totalSkills={totalSkills}
          candidateName={candidateName}
          roleBadge={roleBadge}
        />
      }
      sidebar={<Sidebar steps={stepState} onStepClick={handleStepClick} />}
      overlay={<LoadingOverlay message={loadingMessage} />}
      toast={
        <ToastNotice
          toast={toast}
          onClose={clearToast}
          onRetry={retryToastAction}
        />
      }
    >
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={currentStep}
          {...getStepTransition(stepDirection, reduced)}
          className="step-panel-transition"
          style={WILL_CHANGE}
        >
          {content}
        </motion.div>
      </AnimatePresence>
    </AppShell>
  );
}

// buildStepState — computes the sidebar step status from application state.
function buildStepState({
  currentStep,
  extraction,
  assessment,
  gapAnalysis,
  learningPlan,
}) {
  const completion = {
    setup:      extraction.status === "success",
    skills:     Boolean(assessment.queue.length),
    assessment: gapAnalysis.status !== "idle",
    gap:        learningPlan.status !== "idle",
    plan:       learningPlan.status === "success",
  };
  const unlocked = {
    setup:      true,
    skills:     extraction.status === "success",
    assessment: Boolean(assessment.queue.length),
    gap:
      gapAnalysis.status !== "idle" ||
      learningPlan.status !== "idle" ||
      currentStep === "gap" ||
      currentStep === "plan",
    plan:
      learningPlan.status !== "idle" ||
      currentStep === "plan" ||
      completion.plan,
  };

  return STEP_LABELS.map(([id, label]) => ({
    id,
    label,
    status:
      currentStep === id
        ? "active"
        : completion[id]
          ? "complete"
          : unlocked[id]
            ? "available"
            : "locked",
  }));
}

export default App;
