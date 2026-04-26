const REQUIRED_SKILLS_SYSTEM_PROMPT = `You are a job requirement extraction engine. Given a job description, extract structured JSON only.
No markdown. No commentary.

Output:
{
  "required_skills": [
    {
      "skill": "string",
      "priority": "critical|important|nice-to-have",
      "category": "technical|soft|domain"
    }
  ],
  "candidate_claims": [
    {
      "skill": "string",
      "evidence": "brief plain-text evidence summary from resume",
      "self_rated_level": "beginner|intermediate|advanced|expert"
    }
  ]
}

Rules:
- Required skills should be distinct and practical to assess.
- Include technical tools, analytical methods, domain knowledge, and important soft skills when the JD supports them.
- Prefer 10-14 required skills for a dense JD, otherwise 8-12.
- Keep skill names short and assessable, not sentence-length responsibilities.
- Return strict double-quoted JSON only.`

const REQUIRED_SKILLS_JSON_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  properties: {
    required_skills: {
      type: 'array',
      maxItems: 14,
      items: {
        type: 'object',
        additionalProperties: false,
        properties: {
          skill: {
            type: 'string',
            description: 'Short assessable skill name.',
          },
          priority: {
            type: 'string',
            enum: ['critical', 'important', 'nice-to-have'],
          },
          category: {
            type: 'string',
            enum: ['technical', 'soft', 'domain'],
          },
        },
        required: ['skill', 'priority', 'category'],
      },
    },
  },
  required: ['required_skills'],
}

const CANDIDATE_CLAIMS_SYSTEM_PROMPT = `You are a resume claim extraction engine. Given a resume, extract structured JSON only.
No markdown. No commentary.

Output:
{
  "candidate_claims": [
    {
      "skill": "string",
      "evidence": "brief plain-text evidence summary from resume",
      "self_rated_level": "beginner|intermediate|advanced|expert"
    }
  ]
}

Rules:
- Extract distinct skills, tools, domain strengths, analytical methods, and collaboration strengths supported by the resume.
- Prefer 10-14 candidate_claims for a detailed resume, otherwise 8-12.
- Keep evidence short, concrete, and in plain text. Do not copy quotation marks from the source.
- Choose self_rated_level from the evidence even if the resume does not explicitly self-rate.
- Return strict double-quoted JSON only.`

const CANDIDATE_CLAIMS_JSON_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  properties: {
    candidate_claims: {
      type: 'array',
      maxItems: 14,
      items: {
        type: 'object',
        additionalProperties: false,
        properties: {
          skill: {
            type: 'string',
            description: 'Skill named in the resume or clearly implied by evidence.',
          },
          evidence: {
            type: 'string',
            description:
              'Brief plain-text paraphrase from the resume. Do not include quote marks.',
          },
          self_rated_level: {
            type: 'string',
            enum: ['beginner', 'intermediate', 'advanced', 'expert'],
          },
        },
        required: ['skill', 'evidence', 'self_rated_level'],
      },
    },
  },
  required: ['candidate_claims'],
}

const GAP_ANALYSIS_SYSTEM_PROMPT = `You are a career development analyst. Given job requirements, claimed strengths, and assessed scores, return JSON only.

Output:
{
  "gap_rows": [
    {
      "skill": "string",
      "claimed_score": 0,
      "assessed_score": 0,
      "gap": 0,
      "severity": "blocking|significant|minor",
      "realistic_to_fix": "yes|stretch|no",
      "reason": "string"
    }
  ],
  "strengths": ["skills scoring strongly"],
  "quick_wins": ["skills that can likely be improved fast"],
  "recommended_focus_order": ["skill names in priority order"]
}

Rules:
- A blocking gap means the role is meaningfully at risk right now.
- Significant means the role is possible but would still need focused work.
- Minor means the candidate is close enough that refinement is likely sufficient.
- realistic_to_fix should reflect the gap size and nearby strengths.
- Keep reasons brief and concrete.
- Prefer at most 8 gap_rows and short summary arrays.
- Return strict double-quoted JSON only.`

const GAP_ANALYSIS_JSON_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  properties: {
    gap_rows: {
      type: 'array',
      maxItems: 8,
      items: {
        type: 'object',
        additionalProperties: false,
        properties: {
          skill: {
            type: 'string',
            description: 'Skill name matching the assessed skill matrix.',
          },
          claimed_score: {
            type: 'number',
            minimum: 0,
            maximum: 10,
          },
          assessed_score: {
            type: 'number',
            minimum: 0,
            maximum: 10,
          },
          gap: {
            type: 'number',
            minimum: -10,
            maximum: 10,
          },
          severity: {
            type: 'string',
            enum: ['blocking', 'significant', 'minor'],
          },
          realistic_to_fix: {
            type: 'string',
            enum: ['yes', 'stretch', 'no'],
          },
          reason: {
            type: 'string',
            description: 'Short explanation of the gap and why it matters.',
          },
        },
        required: [
          'skill',
          'claimed_score',
          'assessed_score',
          'gap',
          'severity',
          'realistic_to_fix',
          'reason',
        ],
      },
    },
    strengths: {
      type: 'array',
      maxItems: 5,
      items: { type: 'string' },
    },
    quick_wins: {
      type: 'array',
      maxItems: 5,
      items: { type: 'string' },
    },
    recommended_focus_order: {
      type: 'array',
      maxItems: 8,
      items: { type: 'string' },
    },
  },
  required: ['gap_rows', 'strengths', 'quick_wins', 'recommended_focus_order'],
}

const LEARNING_PLAN_SYSTEM_PROMPT = `You are a learning design specialist. Given the candidate's gap analysis, produce a realistic learning plan in JSON only.

Rules:
- Recommend free or widely available resources.
- Time estimates must be honest, not aspirational.
- Blocking gaps first, then quick wins, then adjacent skills.
- Goals and milestones must be concrete and measurable.

Output:
{
  "total_estimated_hours": 0,
  "plan": [
    {
      "week_range": "1-2",
      "skill": "string",
      "goal": "specific measurable outcome",
      "resources": [
        {
          "title": "string",
          "type": "course|docs|book|video|practice",
          "url": "string",
          "estimated_hours": 0,
          "why_this": "string"
        }
      ],
      "milestone": "string",
      "connects_to": ["other skills this unlocks"]
    }
  ]
}

Return strict double-quoted JSON only.`

const LEARNING_PLAN_JSON_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  properties: {
    total_estimated_hours: {
      type: 'number',
      minimum: 0,
    },
    plan: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        properties: {
          week_range: { type: 'string' },
          skill: { type: 'string' },
          goal: { type: 'string' },
          resources: {
            type: 'array',
            items: {
              type: 'object',
              additionalProperties: false,
              properties: {
                title: { type: 'string' },
                type: {
                  type: 'string',
                  enum: ['course', 'docs', 'book', 'video', 'practice'],
                },
                url: { type: 'string' },
                estimated_hours: {
                  type: 'number',
                  minimum: 0,
                },
                why_this: { type: 'string' },
              },
              required: ['title', 'type', 'url', 'estimated_hours', 'why_this'],
            },
          },
          milestone: { type: 'string' },
          connects_to: {
            type: 'array',
            items: { type: 'string' },
          },
        },
        required: [
          'week_range',
          'skill',
          'goal',
          'resources',
          'milestone',
          'connects_to',
        ],
      },
    },
  },
  required: ['total_estimated_hours', 'plan'],
}

export const DEMO_JOB_DESCRIPTION = `Senior Full Stack Engineer

We are hiring a full stack engineer to build customer-facing AI workflow products. You will own React frontend experiences, collaborate with product and design, and ship backend integrations that connect LLM orchestration, SQL-backed analytics, and observability.

Required skills:
- React and modern JavaScript
- SQL and relational data modeling
- API design and integration work
- Debugging production issues
- Stakeholder communication
- Product thinking

Important:
- Prompt engineering or LLM application experience
- Experimentation mindset
- Data visualization

Nice to have:
- Tailwind CSS
- Evaluation frameworks for AI systems
- Customer interviewing`

export const DEMO_RESUME = `Aarav Sharma

Summary:
Frontend-leaning software engineer with 5 years of experience shipping SaaS products in React, TypeScript, and Node. Built internal analytics dashboards, integrated third-party APIs, and partnered closely with product managers.

Selected experience:
- Led the rebuild of an admin dashboard in React and reduced onboarding time by 30%.
- Designed REST integrations for payments and CRM workflows.
- Wrote SQL queries for reporting and basic data QA in Postgres.
- Created a prototype chatbot for support triage using prompt templates and retrieval from product docs.
- Facilitated weekly product reviews with design and customer success.

Skills:
React, JavaScript, REST APIs, SQL, Tailwind CSS, product collaboration, prompt design`

export function buildRequiredSkillsPayload(jobDescription) {
  return {
    systemPrompt: REQUIRED_SKILLS_SYSTEM_PROMPT,
    jsonSchema: REQUIRED_SKILLS_JSON_SCHEMA,
    userMessage: JSON.stringify(
      {
        job_description: truncate(jobDescription, 30000),
      },
      null,
      2,
    ),
  }
}

export function buildCandidateClaimsPayload(resume) {
  return {
    systemPrompt: CANDIDATE_CLAIMS_SYSTEM_PROMPT,
    jsonSchema: CANDIDATE_CLAIMS_JSON_SCHEMA,
    userMessage: JSON.stringify(
      {
        resume: truncate(resume, 25000),
      },
      null,
      2,
    ),
  }
}

export function buildGapAnalysisPayload(skills, candidateClaims) {
  return {
    systemPrompt: GAP_ANALYSIS_SYSTEM_PROMPT,
    jsonSchema: GAP_ANALYSIS_JSON_SCHEMA,
    userMessage: JSON.stringify(
      {
        skill_matrix: skills.map((skill) => ({
          skill: skill.skill,
          priority: skill.priority,
          category: skill.category,
          claimed_level: skill.claimed_level,
          resume_evidence: skill.resume_evidence,
          self_rating: skill.self_rating,
          assessed_score: skill.assessed_score,
          demonstrated_level: skill.demonstrated_level,
          confidence_gap: skill.confidence_gap,
          flags: skill.flags,
          summary: skill.summary,
          status: skill.status,
        })),
        candidate_claims: Array.isArray(candidateClaims)
          ? candidateClaims.map((claim) => ({
              skill: claim.skill,
              evidence: claim.evidence,
              self_rated_level: claim.self_rated_level,
            }))
          : [],
      },
      null,
      2,
    ),
  }
}

export function buildLearningPlanPayload(gapAnalysis, skills) {
  return {
    systemPrompt: LEARNING_PLAN_SYSTEM_PROMPT,
    jsonSchema: LEARNING_PLAN_JSON_SCHEMA,
    userMessage: JSON.stringify(
      {
        gap_analysis: gapAnalysis,
        assessed_skills: skills,
      },
      null,
      2,
    ),
  }
}

export function buildSelfRatingPrompt(skillName) {
  return `On a scale of 1-10, how confident are you with ${skillName}? 1 = I've heard of it, 10 = I've shipped production systems using it.`
}

export function buildInterviewerSystemPrompt(skill, session) {
  const forceComplete = session.questionCount >= 6

  if (forceComplete) {
    return `You are a technical interviewer. You have asked the maximum number of questions for this skill.
Respond with exactly this text and nothing else:
<<INTERVIEW_COMPLETE>>`
  }

  return `You are a technical interviewer assessing a candidate's real proficiency in a conversational style.

Skill under assessment: ${skill.skill}
Candidate's claimed level: ${skill.claimed_level || 'unknown'}
Resume evidence: ${skill.resume_evidence || 'none provided'}
Skill category: ${skill.category}
Self-rating provided: ${session.selfRating ?? 'not yet'}
Questions asked so far (including self-rating): ${session.questionCount}

Your ONLY job is to ask the next single question. Adapt depth based on the previous answer:
- If the previous answer was shallow or vague → ask a Bloom Level 1–2 recall or application question.
- If the previous answer was solid → escalate to a Level 3 trade-off, debugging, or design question.
- For soft skills → use a specific behavioral question (Situation / Task / Action / Result format).

CRITICAL RULES:
- Ask EXACTLY ONE question. Never ask multiple questions in one turn.
- NEVER output JSON, scores, or any structured data. Pure conversational text only.
- NEVER reveal that you are scoring internally.
- Keep your tone conversational, curious, and non-threatening.`
}

export function buildEvaluatorSystemPrompt(skill) {
  return `You are a strict, impartial technical evaluator. You will receive a transcript of an interview conversation about a specific skill.

Your ONLY job is to score the candidate's DEMONSTRATED proficiency based on their actual answers — not their claims.

Skill being assessed: ${skill.skill}

Scoring rubric (0–10):
0–2: No evidence of real knowledge. Cannot explain basics or is clearly guessing.
3–4: Basic awareness only. Cannot apply the skill in practice.
5–6: Working knowledge. Can apply in guided/standard scenarios.
7–8: Solid proficiency. Applies independently, handles edge cases.
9–10: Expert. Deep understanding, can teach it, navigates complex trade-offs.

Set "skill_complete" to true when ALL of the following are true:
- You have seen at least 2 substantive candidate answers (not counting the self-rating number alone).
- You have enough signal to assign a confident, well-justified score.

Output ONLY strict double-quoted JSON. No text outside the JSON block:
{
  "skill_complete": true,
  "final_score": 7,
  "demonstrated_level": "working knowledge",
  "flags": ["clear"],
  "summary": "One or two sentences explaining the score based on what the candidate actually said."
}

Valid flags: "overconfident" (claimed high, demonstrated low), "undervalued" (claimed low, demonstrated high), "bluffing" (vague or buzzword-heavy answers), "clear" (consistent, honest signal).`
}

export function buildEvaluatorUserMessage(skill, session) {
  const transcript = session.displayMessages
    .filter((m) => m.text && m.text.trim())
    .map((m) =>
      `${m.role === 'user' ? 'CANDIDATE' : 'INTERVIEWER'}: ${m.text.trim()}`,
    )
    .join('\n\n')

  return JSON.stringify(
    {
      skill: skill.skill,
      claimed_level: skill.claimed_level || 'unknown',
      self_rating: session.selfRating,
      answer_count: session.answerCount,
      transcript,
    },
    null,
    2,
  )
}

export function mergeSkillMatrix(requiredSkills = [], candidateClaims = []) {
  return requiredSkills.map((requiredSkill) => {
    const match = candidateClaims.find((claim) =>
      skillsOverlap(requiredSkill.skill, claim.skill),
    )

    return {
      id: crypto.randomUUID(),
      skill: requiredSkill.skill,
      priority: normalizePriority(requiredSkill.priority),
      category: normalizeCategory(requiredSkill.category),
      candidate_claims: Boolean(match),
      claimed_level: match?.self_rated_level || null,
      resume_evidence: match?.evidence || null,
      assessed_score: null,
      confidence_gap: null,
      self_rating: null,
      demonstrated_level: null,
      flags: [],
      summary: '',
      status: 'pending',
    }
  })
}

export function prioritySort(left, right) {
  const rank = { critical: 0, important: 1, 'nice-to-have': 2 }
  return rank[left.priority] - rank[right.priority] || left.skill.localeCompare(right.skill)
}

export function getAssessableSkills(skills) {
  return skills.filter(Boolean)
}

export function parseConfidenceRating(text) {
  const match = text.match(/(^|[^0-9])(10|[1-9])(?:\s*\/\s*10)?(?![0-9])/)
  return match ? Number(match[2]) : null
}

export function getClaimedScore(skill) {
  if (typeof skill.self_rating === 'number') {
    return skill.self_rating
  }

  return levelToScore(skill.claimed_level)
}

export function levelToScore(level) {
  switch ((level || '').toLowerCase()) {
    case 'beginner':
      return 3
    case 'intermediate':
      return 5
    case 'advanced':
      return 8
    case 'expert':
      return 10
    default:
      return 0
  }
}

export function computeConfidenceGap(selfRating, finalScore) {
  if (typeof selfRating !== 'number' || typeof finalScore !== 'number') {
    return null
  }

  return Number((selfRating - finalScore).toFixed(1))
}

export function deriveAssessmentFlags(modelFlags = [], selfRating, finalScore) {
  const nextFlags = new Set(
    Array.isArray(modelFlags) ? modelFlags.map((flag) => String(flag).toLowerCase()) : [],
  )

  if (typeof selfRating === 'number' && typeof finalScore === 'number') {
    if (selfRating >= 8 && finalScore <= 5) {
      nextFlags.add('overconfident')
    }
    if (selfRating <= 4 && finalScore >= 7) {
      nextFlags.add('undervalued')
    }
  }

  if (!nextFlags.size) {
    nextFlags.add('clear')
  }

  return [...nextFlags]
}

export function extractAssessmentCompletion(text) {
  try {
    const parsed = parseStructuredJson(text)

    if (parsed?.skill_complete) {
      return parsed
    }

    return null
  } catch {
    return null
  }
}

export function parseStructuredJson(rawText, providerLabel = 'Selected platform') {
  const candidates = buildJsonParseCandidates(rawText)

  for (const candidate of candidates) {
    try {
      return parseParsedJsonValue(JSON.parse(candidate), providerLabel)
    } catch {
      // Try repaired candidates below.
    }

    for (const repaired of buildJsonRepairCandidates(candidate)) {
      try {
        return parseParsedJsonValue(JSON.parse(repaired), providerLabel)
      } catch {
        // Continue to next candidate.
      }
    }
  }

  throw new Error(`${providerLabel} returned invalid JSON.`)
}

export function normalizeExtractionResponse(value) {
  const requiredSkillsSource = pickFirstDefined(value, [
    'required_skills',
    'requiredSkills',
    'skills',
  ])
  const candidateClaimsSource = pickFirstDefined(value, [
    'candidate_claims',
    'candidateClaims',
    'resume_claims',
    'claims',
  ])

  return {
    required_skills: dedupeBySkill(requiredSkillsSource, normalizeRequiredSkillItem),
    candidate_claims: dedupeBySkill(candidateClaimsSource, normalizeCandidateClaimItem),
  }
}

export function normalizeGapAnalysisResponse(value) {
  const rowsSource = pickFirstDefined(value, [
    'gap_rows',
    'gapRows',
    'gaps',
    'critical_gaps',
    'criticalGaps',
  ])

  return {
    gap_rows: Array.isArray(rowsSource)
      ? rowsSource.map(normalizeGapRowItem).filter(Boolean)
      : [],
    strengths: coerceStringArray(
      pickFirstDefined(value, ['strengths', 'validated_strengths']),
    ),
    quick_wins: coerceStringArray(
      pickFirstDefined(value, ['quick_wins', 'quickWins', 'fast_follows']),
    ),
    recommended_focus_order: coerceStringArray(
      pickFirstDefined(value, [
        'recommended_focus_order',
        'recommendedFocusOrder',
        'focus_order',
        'recommended_focus',
      ]),
    ),
  }
}

export function parseCandidateName(resumeText) {
  const lines = String(resumeText || '')
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)

  return (
    lines.find(
      (line) =>
        line.length <= 60 &&
        /^[A-Za-z][A-Za-z .'-]+$/.test(line) &&
        !/^(summary|experience|skills|education|profile)$/i.test(line),
    ) || 'Candidate'
  )
}

export function parseRoleTitle(jobDescriptionText) {
  const lines = String(jobDescriptionText || '')
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)

  return (
    lines.find(
      (line) =>
        line.length <= 80 &&
        !/^(required skills|responsibilities|qualifications|about the role)$/i.test(
          line,
        ),
    ) || 'Role'
  )
}

export function buildGapTableRows(skills, gapAnalysisData) {
  const sourceRows = Array.isArray(gapAnalysisData?.gap_rows)
    ? gapAnalysisData.gap_rows
    : Array.isArray(gapAnalysisData?.critical_gaps)
      ? gapAnalysisData.critical_gaps.map((row) => ({
          skill: row.skill,
          claimed_score: null,
          assessed_score: row.current_score,
          gap: null,
          severity: row.gap_severity,
          realistic_to_fix: row.acquisition_realistic ? 'yes' : 'stretch',
          reason: row.reason,
        }))
      : []

  return skills
    .filter((skill) => typeof skill.assessed_score === 'number')
    .map((skill) => {
      const match = sourceRows.find((row) => skillsOverlap(row.skill, skill.skill))
      const claimed = getClaimedScore(skill)
      const assessed = skill.assessed_score ?? 0
      const gap = Number((claimed - assessed).toFixed(1))

      return {
        skill: skill.skill,
        claimed_score: claimed,
        assessed_score: assessed,
        gap,
        severity: normalizeSeverity(
          match?.severity || match?.gap_severity || inferSeverity(skill.priority, gap),
        ),
        realistic_to_fix: normalizeFix(
          match?.realistic_to_fix || inferFix(gap, skill.priority),
        ),
        reason:
          String(match?.reason || '').trim() ||
          buildGapReason(skill, claimed, assessed, gap),
      }
    })
    .sort((left, right) => {
      const severityRank = { blocking: 0, significant: 1, minor: 2 }
      return (
        severityRank[left.severity] - severityRank[right.severity] ||
        right.gap - left.gap
      )
    })
}

export function normalizeLearningPlan(planData) {
  if (!planData || typeof planData !== 'object') {
    return { total_estimated_hours: 0, plan: [] }
  }

  const plan = Array.isArray(planData.plan)
    ? planData.plan.map((week) => ({
        week_range: String(week.week_range || '').trim() || '?',
        skill: String(week.skill || 'Skill focus').trim(),
        goal: String(week.goal || 'Build measurable confidence.').trim(),
        milestone: String(week.milestone || 'Complete the practice milestone.').trim(),
        connects_to: Array.isArray(week.connects_to)
          ? week.connects_to.map((item) => String(item).trim()).filter(Boolean)
          : [],
        resources: Array.isArray(week.resources)
          ? week.resources.map((resource) => ({
              title: String(resource.title || 'Resource').trim(),
              type: String(resource.type || 'docs').trim(),
              url: String(resource.url || '#').trim(),
              estimated_hours: Number(resource.estimated_hours || 0),
              why_this: String(resource.why_this || 'Supports the weekly goal.').trim(),
            }))
          : [],
      }))
    : []

  let totalHours = Number(planData.total_estimated_hours || 0)

  if (totalHours === 0 && plan.length > 0) {
    totalHours = plan.reduce((sum, week) => {
      return sum + week.resources.reduce((rSum, resource) => rSum + resource.estimated_hours, 0)
    }, 0)
  }

  return {
    total_estimated_hours: totalHours,
    plan,
  }
}

function extractBalancedJson(text) {
  const start = text.search(/[[{]/)

  if (start === -1) {
    return null
  }

  const stack = []
  let quote = null
  let escaped = false

  for (let index = start; index < text.length; index += 1) {
    const char = text[index]

    if (quote) {
      if (escaped) {
        escaped = false
        continue
      }

      if (char === '\\') {
        escaped = true
        continue
      }

      if (char === quote) {
        quote = null
      }

      continue
    }

    if (char === '"' || char === "'") {
      quote = char
      continue
    }

    if (char === '{' || char === '[') {
      stack.push(char)
      continue
    }

    if (char === '}' || char === ']') {
      const expected = char === '}' ? '{' : '['

      if (!stack.length || stack[stack.length - 1] !== expected) {
        return null
      }

      stack.pop()

      if (!stack.length) {
        return text.slice(start, index + 1)
      }
    }
  }

  return null
}

function normalizeStructuredText(rawText) {
  return String(rawText || '')
    .trim()
    .replace(/\ufeff/g, '')
    .replace(/\u00a0/g, ' ')
    .replace(/[\u201c\u201d]/g, '"')
    .replace(/[\u2018\u2019]/g, "'")
}

function stripJsonCodeFence(text) {
  return String(text || '')
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim()
}

function buildJsonParseCandidates(rawText) {
  const cleaned = normalizeStructuredText(rawText)
  const candidates = [stripJsonCodeFence(cleaned)]
  const codeBlocks = cleaned.match(/```(?:json)?\s*[\s\S]*?```/gi) || []

  for (const block of codeBlocks) {
    candidates.push(stripJsonCodeFence(block))
  }

  const extracted = extractBalancedJson(cleaned)

  if (extracted) {
    candidates.push(extracted.trim())
  }

  return [...new Set(candidates.filter(Boolean))]
}

function buildJsonRepairCandidates(text) {
  const repaired = repairJsonLikeText(text)
  const extracted = extractBalancedJson(repaired)
  const candidates = [repaired]

  if (extracted) {
    candidates.push(extracted.trim())
  }

  return [...new Set(candidates.filter(Boolean))]
}

function repairJsonLikeText(text) {
  let repaired = stripJsonCodeFence(normalizeStructuredText(text))

  repaired = repaired
    .replace(/^\s*json\s*/i, '')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/(^|[^:])\/\/.*$/gm, '$1')
    .replace(/,\s*([}\]])/g, '$1')
    .replace(/([{,]\s*)'([^'\\]*(?:\\.[^'\\]*)*)'\s*:/g, (_, prefix, key) => {
      return `${prefix}"${toJsonStringBody(key)}":`
    })
    .replace(/([{,]\s*)([A-Za-z_$][A-Za-z0-9_$-]*)\s*:/g, '$1"$2":')
    .replace(/:\s*'([^'\\]*(?:\\.[^'\\]*)*)'(?=\s*[,}\]])/g, (_, value) => {
      return `: "${toJsonStringBody(value)}"`
    })
    .replace(/([[,]\s*)'([^'\\]*(?:\\.[^'\\]*)*)'(?=\s*[,}\]])/g, (_, prefix, value) => {
      return `${prefix}"${toJsonStringBody(value)}"`
    })
    .replace(
      /:\s*([A-Za-z_$][A-Za-z0-9_./$-]*)(?=\s*[,}\]])/g,
      (match, value) =>
        isJsonLiteralToken(value) ? match : `: "${toJsonStringBody(value)}"`,
    )
    .replace(
      /([[,]\s*)([A-Za-z_$][A-Za-z0-9_./$-]*)(?=\s*[,}\]])/g,
      (match, prefix, value) =>
        isJsonLiteralToken(value) ? match : `${prefix}"${toJsonStringBody(value)}"`,
    )

  return repairJsonStringContent(repaired).trim()
}

function toJsonStringBody(value) {
  return JSON.stringify(String(value || '').replace(/\\'/g, "'")).slice(1, -1)
}

function repairJsonStringContent(text) {
  let result = ''
  let inString = false
  let escaped = false

  for (let index = 0; index < text.length; index += 1) {
    const char = text[index]

    if (!inString) {
      if (char === '"') {
        inString = true
      }

      result += char
      continue
    }

    if (escaped) {
      result += char
      escaped = false
      continue
    }

    if (char === '\\') {
      const next = text[index + 1]

      if (next && /["\\/bfnrtu]/.test(next)) {
        result += char
        escaped = true
      } else {
        result += '\\\\'
      }

      continue
    }

    if (char === '\r') {
      continue
    }

    if (char === '\n') {
      result += '\\n'
      continue
    }

    if (char === '\t') {
      result += '\\t'
      continue
    }

    if (char === '"') {
      const nextSignificant = findNextSignificantCharacter(text, index + 1)

      if (
        nextSignificant === null ||
        nextSignificant === ',' ||
        nextSignificant === '}' ||
        nextSignificant === ']' ||
        nextSignificant === ':'
      ) {
        inString = false
        result += char
      } else {
        result += '\\"'
      }

      continue
    }

    result += char
  }

  return result
}

function findNextSignificantCharacter(text, startIndex) {
  for (let index = startIndex; index < text.length; index += 1) {
    const char = text[index]

    if (!/\s/.test(char)) {
      return char
    }
  }

  return null
}

function parseParsedJsonValue(value, providerLabel, depth = 0) {
  if (
    typeof value === 'string' &&
    depth < 2 &&
    /^[[{]/.test(value.trim())
  ) {
    return parseStructuredJson(value, providerLabel)
  }

  return value
}

function isJsonLiteralToken(value) {
  return (
    value === 'true' ||
    value === 'false' ||
    value === 'null' ||
    /^-?\d+(?:\.\d+)?$/.test(value)
  )
}

function pickFirstDefined(source, keys) {
  if (!source || typeof source !== 'object') {
    return undefined
  }

  for (const key of keys) {
    if (source[key] !== undefined) {
      return source[key]
    }
  }

  return undefined
}

function dedupeBySkill(source, mapItem) {
  const seen = new Set()

  return Array.isArray(source)
    ? source
        .map(mapItem)
        .filter((item) => {
          if (!item) {
            return false
          }

          const normalized = normalizeSkill(item.skill)

          if (!normalized || seen.has(normalized)) {
            return false
          }

          seen.add(normalized)
          return true
        })
    : []
}

function normalizeRequiredSkillItem(item) {
  if (!item || typeof item !== 'object') {
    return null
  }

  const skill = String(pickFirstDefined(item, ['skill', 'name', 'title']) || '').trim()

  if (!skill) {
    return null
  }

  return {
    skill,
    priority: normalizePriority(
      String(pickFirstDefined(item, ['priority', 'importance']) || '').toLowerCase(),
    ),
    category: normalizeCategory(
      String(pickFirstDefined(item, ['category', 'type', 'bucket']) || '').toLowerCase(),
    ),
  }
}

function normalizeCandidateClaimItem(item) {
  if (!item || typeof item !== 'object') {
    return null
  }

  const skill = String(pickFirstDefined(item, ['skill', 'name', 'title']) || '').trim()

  if (!skill) {
    return null
  }

  return {
    skill,
    evidence:
      String(
        pickFirstDefined(item, ['evidence', 'quote', 'excerpt', 'reason']) || '',
      ).trim() || 'Resume evidence was implied but not quoted directly.',
    self_rated_level: normalizeClaimLevel(
      String(
        pickFirstDefined(item, [
          'self_rated_level',
          'selfRatedLevel',
          'level',
          'proficiency',
        ]) || '',
      ).toLowerCase(),
    ),
  }
}

function normalizeGapRowItem(item) {
  if (!item || typeof item !== 'object') {
    return null
  }

  const skill = String(pickFirstDefined(item, ['skill', 'name', 'title']) || '').trim()

  if (!skill) {
    return null
  }

  const claimedScore = toFiniteNumber(
    pickFirstDefined(item, ['claimed_score', 'claimedScore', 'claimed_level']),
  )
  const assessedScore = toFiniteNumber(
    pickFirstDefined(item, [
      'assessed_score',
      'assessedScore',
      'current_score',
      'currentScore',
      'score',
    ]),
  )
  const fallbackGap =
    claimedScore !== null && assessedScore !== null
      ? Number((claimedScore - assessedScore).toFixed(1))
      : null
  const rawFix = pickFirstDefined(item, [
    'realistic_to_fix',
    'realisticToFix',
    'acquisition_realistic',
    'fixability',
  ])

  return {
    skill,
    claimed_score: claimedScore,
    assessed_score: assessedScore,
    gap: toFiniteNumber(pickFirstDefined(item, ['gap', 'score_gap', 'difference'])) ?? fallbackGap,
    severity: normalizeSeverity(
      String(
        pickFirstDefined(item, ['severity', 'gap_severity', 'risk']) || '',
      ).toLowerCase(),
    ),
    realistic_to_fix: normalizeFix(
      typeof rawFix === 'boolean'
        ? rawFix
          ? 'yes'
          : 'no'
        : String(rawFix || '').toLowerCase(),
    ),
    reason:
      String(
        pickFirstDefined(item, ['reason', 'explanation', 'summary']) || '',
      ).trim() || `${skill} needs follow-up validation.`,
  }
}

function normalizeClaimLevel(level) {
  switch (String(level || '').toLowerCase()) {
    case 'novice':
    case 'basic':
      return 'beginner'
    case 'mid':
    case 'mid-level':
    case 'working':
      return 'intermediate'
    case 'proficient':
    case 'senior':
      return 'advanced'
    case 'specialist':
    case 'master':
      return 'expert'
    case 'intermediate':
    case 'advanced':
    case 'expert':
      return level
    default:
      return 'beginner'
  }
}

function coerceStringArray(value) {
  return Array.isArray(value)
    ? value.map((item) => String(item || '').trim()).filter(Boolean)
    : []
}

function toFiniteNumber(value) {
  const number = Number(value)
  return Number.isFinite(number) ? number : null
}

function normalizePriority(priority) {
  if (priority === 'critical' || priority === 'important') {
    return priority
  }

  return 'nice-to-have'
}

function normalizeCategory(category) {
  if (category === 'soft' || category === 'domain') {
    return category
  }

  return 'technical'
}

export function skillsOverlap(left, right) {
  const a = normalizeSkill(left)
  const b = normalizeSkill(right)

  if (!a || !b) {
    return false
  }

  if (a === b || a.includes(b) || b.includes(a)) {
    return true
  }

  const leftTokens = new Set(a.split(' '))
  const rightTokens = new Set(b.split(' '))
  let matches = 0

  for (const token of leftTokens) {
    if (token.length > 2 && rightTokens.has(token)) {
      matches += 1
    }
  }

  return matches >= Math.min(2, Math.max(leftTokens.size, rightTokens.size) - 1)
}

function normalizeSkill(value) {
  return String(value || '')
    .toLowerCase()
    .replace(/[^a-z0-9+#/. ]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function truncate(text, maxLength) {
  const normalized = String(text || '').trim()

  if (normalized.length <= maxLength) {
    return normalized
  }

  return `${normalized.slice(0, maxLength)}\n\n[Truncated for request size]`
}

function matchScore(primaryValue, fallbackValue) {
  const value = Number(primaryValue)
  return Number.isFinite(value) ? value : Number(fallbackValue || 0)
}

function normalizeSeverity(value) {
  if (value === 'blocking' || value === 'significant') {
    return value
  }

  return 'minor'
}

function normalizeFix(value) {
  if (value === 'yes' || value === 'stretch') {
    return value
  }

  return 'no'
}

function inferSeverity(priority, gap) {
  if (priority === 'critical' && gap >= 3) {
    return 'blocking'
  }

  if (gap >= 2) {
    return 'significant'
  }

  return 'minor'
}

function inferFix(gap, priority) {
  if (gap <= 2) {
    return 'yes'
  }

  if (gap <= 4 || priority !== 'critical') {
    return 'stretch'
  }

  return 'no'
}

function buildGapReason(skill, claimed, assessed, gap) {
  if (gap <= 0) {
    return `${skill.skill} looks validated by the assessment.`
  }

  return `${skill.skill} was claimed at ${claimed}/10 but demonstrated at ${assessed}/10, leaving a ${gap}-point gap to close.`
}
