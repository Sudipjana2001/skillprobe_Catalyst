import { useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import {
  EASING,
  VARIANTS,
  WILL_CHANGE,
} from '../lib/motion.js'
import { useMotionPreference } from '../lib/motion-context.js'
import { ApiKeyValidator, TextSanitizer } from '../lib/security.js'

function UploadScreen({
  platformOptions,
  selectedPlatformId,
  selectedPlatform,
  platformProfile,
  onPlatformChange,
  onPlatformApiKeyChange,
  onPlatformModelChange,
  onPlatformEndpointChange,
  documents,
  onDocumentText,
  onDocumentFile,
  onExtractSkills,
  extractionLoading,
}) {
  const { duration, reduced } = useMotionPreference()
  const [modes, setModes] = useState({
    jobDescription: 'upload',
    resume: 'upload',
  })
  const jobInputRef = useRef(null)
  const resumeInputRef = useRef(null)
  const validator = new ApiKeyValidator(selectedPlatformId)
  const apiKeyLooksValid = validator.looksValid(platformProfile.apiKey)

  const readyToExtract =
    platformProfile.apiKey.trim() &&
    platformProfile.model.trim() &&
    platformProfile.endpoint.trim() &&
    documents.jobDescription.text.trim() &&
    documents.resume.text.trim()

  return (
    <section className="step-surface step-surface--setup">
      <div className="section-heading">
        <div>
          <p className="eyebrow">Step 1</p>
          <h1 className="panel-title">Setup</h1>
        </div>
      </div>

      <div className="setup-stack">
        <motion.div
          className="panel-card setup-api-card"
          variants={VARIANTS.fadeUp}
          initial="hidden"
          animate="visible"
          transition={{ duration: duration.standard, ease: EASING.enter }}
          style={WILL_CHANGE}
        >
          <div className="setup-api-grid">
            <div className="form-group">
              <label className="form-label" htmlFor="platform-select">
                Platform
              </label>
              <select
                id="platform-select"
                className="form-select"
                value={selectedPlatformId}
                onChange={(event) => onPlatformChange(event.target.value)}
              >
                {platformOptions.map((option) => (
                  <option key={option.id} value={option.id}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="platform-model">
                Model
              </label>
              <input
                id="platform-model"
                type="text"
                className="form-input"
                value={platformProfile.model}
                onChange={(event) => onPlatformModelChange(event.target.value)}
                placeholder="Enter the model id"
                autoComplete="off"
                spellCheck="false"
                maxLength={TextSanitizer.MAX_MODEL_LENGTH}
              />
              <p className="form-hint">{selectedPlatform.modelHint}</p>
            </div>
          </div>

          {selectedPlatform.endpointEditable ? (
            <div className="form-group">
              <label className="form-label" htmlFor="platform-endpoint">
                Chat Completions Endpoint
              </label>
              <input
                id="platform-endpoint"
                type="text"
                className="form-input"
                value={platformProfile.endpoint}
                onChange={(event) => onPlatformEndpointChange(event.target.value)}
                placeholder="https://your-platform.example/v1/chat/completions"
                autoComplete="off"
                spellCheck="false"
                maxLength={TextSanitizer.MAX_ENDPOINT_LENGTH}
              />
              <p className="form-hint">
                Use an OpenAI-compatible v1/chat/completions endpoint.
              </p>
            </div>
          ) : (
            <p className="form-hint">
              Endpoint: {platformProfile.endpoint}
            </p>
          )}

          <div className="form-group">
            <label className="form-label" htmlFor="platform-api-key">
              {selectedPlatform.keyLabel}
            </label>
            <div className="form-input-shell">
              <input
                id="platform-api-key"
                type="password"
                className="form-input"
                value={platformProfile.apiKey}
                onChange={(event) => onPlatformApiKeyChange(event.target.value)}
                placeholder={selectedPlatform.keyPlaceholder}
                autoComplete="off"
                spellCheck="false"
                maxLength={TextSanitizer.MAX_API_KEY_LENGTH}
              />
              <AnimatePresence>
                {apiKeyLooksValid ? (
                  <motion.span
                    key="api-valid"
                    className="form-validity"
                    initial={{ opacity: 0, scale: 0.5 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.5 }}
                    transition={reduced ? { duration: 0.01 } : EASING.spring}
                    style={WILL_CHANGE}
                  >
                    ✓
                  </motion.span>
                ) : null}
              </AnimatePresence>
            </div>
            <p className="form-hint">
              Never stored. Lives in memory only, with one key cached per platform
              for this session.
            </p>
          </div>
        </motion.div>

        <div className="setup-grid">
          <motion.div
            className="panel-card setup-document-card"
            variants={VARIANTS.fadeUp}
            initial="hidden"
            animate="visible"
            transition={{ duration: duration.standard, ease: EASING.enter, delay: reduced ? 0 : 0.06 }}
            style={WILL_CHANGE}
          >
            <DocumentPane
              id="job-description"
              title="Job Description"
              mode={modes.jobDescription}
              document={documents.jobDescription}
              accept=".txt,.pdf"
              toggleMode={(mode) =>
                setModes((current) => ({ ...current, jobDescription: mode }))
              }
              inputRef={jobInputRef}
              onTextChange={(value) => onDocumentText('jobDescription', value)}
              onFileChange={(file) => onDocumentFile('jobDescription', file)}
            />
          </motion.div>

          <motion.div
            className="panel-card setup-document-card"
            variants={VARIANTS.fadeUp}
            initial="hidden"
            animate="visible"
            transition={{ duration: duration.standard, ease: EASING.enter, delay: reduced ? 0 : 0.12 }}
            style={WILL_CHANGE}
          >
            <DocumentPane
              id="resume"
              title="Resume"
              mode={modes.resume}
              document={documents.resume}
              accept=".pdf"
              toggleMode={(mode) =>
                setModes((current) => ({ ...current, resume: mode }))
              }
              inputRef={resumeInputRef}
              onTextChange={(value) => onDocumentText('resume', value)}
              onFileChange={(file) => onDocumentFile('resume', file)}
            />
          </motion.div>
        </div>
      </div>

      <div className="panel-footer panel-footer--setup">
        <motion.button
          type="button"
          className="btn btn-primary"
          disabled={!readyToExtract || extractionLoading}
          onClick={onExtractSkills}
          whileHover={!readyToExtract || extractionLoading ? undefined : { scale: 1.04 }}
          whileTap={!readyToExtract || extractionLoading ? undefined : { scale: 0.94 }}
          transition={reduced ? { duration: 0.01 } : EASING.gentle}
          style={WILL_CHANGE}
        >
          <AnimatePresence mode="wait" initial={false}>
            {extractionLoading ? (
              <motion.span
                key="spinner"
                className="btn-content"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: duration.fast }}
                style={WILL_CHANGE}
              >
                <span className="inline-spinner" />
                Extracting...
              </motion.span>
            ) : (
              <motion.span
                key="label"
                className="btn-content"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: duration.fast }}
                style={WILL_CHANGE}
              >
                Extract Skills →
              </motion.span>
            )}
          </AnimatePresence>
        </motion.button>
      </div>
    </section>
  )
}

function DocumentPane({
  id,
  title,
  mode,
  document,
  accept,
  toggleMode,
  inputRef,
  onTextChange,
  onFileChange,
}) {
  const { duration } = useMotionPreference()
  const isUpload = mode === 'upload'

  return (
    <div className="document-pane">
      <div className="document-pane__header">
        <div>
          <label className="form-label" htmlFor={`${id}-textarea`}>
            {title}
          </label>
        </div>
        <div className="mode-toggle" role="tablist" aria-label={`${title} mode`}>
          <button
            type="button"
            className={`mode-toggle__button ${!isUpload ? 'active' : ''}`}
            onClick={() => toggleMode('paste')}
          >
            Paste text
          </button>
          <button
            type="button"
            className={`mode-toggle__button ${isUpload ? 'active' : ''}`}
            onClick={() => toggleMode('upload')}
          >
            Upload file
          </button>
        </div>
      </div>

      <AnimatePresence mode="wait" initial={false}>
        {isUpload ? (
          <motion.div
            key="upload"
            className="document-pane__body"
            variants={VARIANTS.fadeIn}
            initial="hidden"
            animate="visible"
            exit="hidden"
            transition={{ duration: duration.standard, ease: EASING.enter }}
            style={WILL_CHANGE}
          >
            <FileDropZone
              accept={accept}
              fileName={document.fileName}
              inputRef={inputRef}
              onFileChange={onFileChange}
            />
          </motion.div>
        ) : (
          <motion.textarea
            key="paste"
            id={`${id}-textarea`}
            className="form-textarea form-textarea--tall"
            rows={10}
            value={document.text}
            onChange={(event) => onTextChange(event.target.value)}
            placeholder={`Paste the ${title.toLowerCase()} here...`}
            variants={VARIANTS.fadeIn}
            initial="hidden"
            animate="visible"
            exit="hidden"
            transition={{ duration: duration.standard, ease: EASING.enter }}
            style={WILL_CHANGE}
          />
        )}
      </AnimatePresence>

      {document.status === 'loading' ? (
        <p className="form-hint">Reading file...</p>
      ) : null}
      <AnimatePresence>
        {document.fileName ? (
          <motion.p
            key={document.fileName}
            className="form-hint"
            variants={VARIANTS.fadeUp}
            initial="hidden"
            animate="visible"
            exit="hidden"
            transition={{ duration: duration.standard, ease: EASING.enter }}
            style={WILL_CHANGE}
          >
            Loaded: {document.fileName}
          </motion.p>
        ) : null}
      </AnimatePresence>
      {document.error ? <p className="form-error">{document.error}</p> : null}
    </div>
  )
}

function FileDropZone({ accept, fileName, inputRef, onFileChange }) {
  const { duration, reduced } = useMotionPreference()
  const [dragActive, setDragActive] = useState(false)

  function handleDrop(event) {
    event.preventDefault()
    setDragActive(false)
    const file = event.dataTransfer.files?.[0]
    if (file) {
      onFileChange(file)
    }
  }

  return (
    <motion.div
      className={`dropzone ${dragActive ? 'is-drag-active' : ''} ${fileName ? 'is-filled' : ''}`}
      onDragOver={(event) => {
        event.preventDefault()
        setDragActive(true)
      }}
      onDragLeave={() => setDragActive(false)}
      onDrop={handleDrop}
      onClick={() => inputRef.current?.click()}
      role="button"
      tabIndex={0}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault()
          inputRef.current?.click()
        }
      }}
      animate={{ scale: dragActive ? 1.01 : 1 }}
      transition={{ duration: duration.fast, ease: EASING.enter }}
      style={WILL_CHANGE}
    >
      <input
        ref={inputRef}
        type="file"
        className="hidden-input"
        accept={accept}
        onChange={(event) => {
          const file = event.target.files?.[0]
          if (file) {
            onFileChange(file)
          }
          event.target.value = ''
        }}
      />
      <div className="dropzone-icon">⤓</div>
      <p className="dropzone-text">Drag and drop here, or click to browse</p>
      <p className="dropzone-hint">{accept.replaceAll(',', ' / ')}</p>
      <AnimatePresence>
        {fileName ? (
          <motion.p
            key={fileName}
            className="dropzone-file"
            variants={VARIANTS.fadeUp}
            initial="hidden"
            animate="visible"
            exit="hidden"
            transition={reduced ? { duration: 0.01 } : EASING.gentle}
            style={WILL_CHANGE}
          >
            {fileName}
          </motion.p>
        ) : null}
      </AnimatePresence>
    </motion.div>
  )
}

export default UploadScreen
