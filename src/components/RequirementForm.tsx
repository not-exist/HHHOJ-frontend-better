import { useEffect, useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { FileCode2, Upload, Play } from 'lucide-react'
import CodeEditor from '@/components/CodeEditor'
import { LANGUAGES } from '@/services/languages'
import type { SubmissionRequirementItem } from '@/types'
import type { SubmissionPartInput } from '@/services/api/types'

type PartState = SubmissionPartInput & { uploadType: 'editor' | 'file' }

interface RequirementFormProps {
  requirements: SubmissionRequirementItem[]
  submitLabel: string
  onSubmit: (parts: SubmissionPartInput[]) => Promise<void>
  disabled?: boolean
  compact?: boolean
}

function initialParts(requirements: SubmissionRequirementItem[]): Record<string, PartState> {
  return Object.fromEntries(requirements.map((item) => [item.name, {
    name: item.name,
    type: item.type,
    field: item.field,
    editor: '',
    language: item.languages?.[0] ?? LANGUAGES[0],
    file: null,
    uploadType: 'editor',
  }]))
}

export default function RequirementForm({ requirements, submitLabel, onSubmit, disabled = false, compact = false }: RequirementFormProps) {
  const { t } = useTranslation()
  const [parts, setParts] = useState(() => initialParts(requirements))
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const requirementKey = requirements.map((item) => `${item.type}:${item.name}:${item.field ?? ''}`).join('|')
  useEffect(() => {
    setParts(initialParts(requirements))
    setErrors({})
    setError('')
  }, [requirementKey])

  const update = (name: string, patch: Partial<PartState>) => {
    setParts((current) => ({ ...current, [name]: { ...current[name], ...patch } }))
    setErrors((current) => ({ ...current, [name]: '' }))
  }

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    const nextErrors: Record<string, string> = {}
    for (const requirement of requirements) {
      const part = parts[requirement.name]
      if (part.uploadType === 'file' && !part.file) nextErrors[requirement.name] = t('problem.fileRequired')
      else if (requirement.type === 'source code' && part.uploadType === 'editor' && !part.editor?.trim()) {
        nextErrors[requirement.name] = t('problem.codeRequired')
      }
    }
    setErrors(nextErrors)
    setError('')
    if (Object.values(nextErrors).some(Boolean)) return

    setSubmitting(true)
    try {
      await onSubmit(requirements.map((requirement) => {
        const { uploadType: _uploadType, ...part } = parts[requirement.name]
        return part
      }))
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <form className={`requirement-form${compact ? ' compact' : ''}`} onSubmit={(event) => void submit(event)}>
      {requirements.map((item) => {
        const part = parts[item.name]
        const fieldName = item.type === 'text' && item.field ? item.field : `${compact ? 'custom_test' : 'answer'}_${item.name}`
        const label = item.type === 'source code'
          ? `${t('problem.sourceCode')}: ${item.name}`
          : item.label ?? item.file_name ?? item.name
        const languages = item.languages?.length ? item.languages : [...LANGUAGES]
        return (
          <fieldset className="requirement-item" key={item.name}>
            <legend><FileCode2 size={15} aria-hidden="true" /> {label}</legend>
            <div className="requirement-options" role="group" aria-label={label}>
              <label>
                <input
                  type="radio"
                  name={`${fieldName}_upload_type`}
                  value="editor"
                  checked={part.uploadType === 'editor'}
                  aria-invalid={Boolean(errors[item.name])}
                  onChange={() => update(item.name, { uploadType: 'editor' })}
                />
                {t('problem.useEditor')}
              </label>
              <label>
                <input
                  type="radio"
                  name={`${fieldName}_upload_type`}
                  value="file"
                  checked={part.uploadType === 'file'}
                  onChange={() => update(item.name, { uploadType: 'file' })}
                />
                {t('problem.uploadFile')}
              </label>
              {item.type === 'source code' && part.uploadType === 'editor' && (
                <label className="requirement-language">
                  <span>{t('problem.language')}</span>
                  <select className="select" value={part.language} onChange={(event) => update(item.name, { language: event.target.value })}>
                    {languages.map((language) => <option key={language} value={language}>{language}</option>)}
                  </select>
                </label>
              )}
            </div>
            {part.uploadType === 'editor' ? (
              item.type === 'source code' ? (
                <CodeEditor
                  value={part.editor ?? ''}
                  language={part.language ?? ''}
                  height={compact ? '14rem' : '22rem'}
                  onChange={(editor) => update(item.name, { editor })}
                />
              ) : (
                <textarea
                  className="input requirement-textarea"
                  aria-label={label}
                  rows={compact ? 4 : 7}
                  value={part.editor ?? ''}
                  aria-invalid={Boolean(errors[item.name])}
                  onChange={(event) => update(item.name, { editor: event.target.value })}
                />
              )
            ) : (
              <input
                className="input requirement-file"
                type="file"
                aria-label={label}
                onChange={(event) => update(item.name, { file: event.target.files?.[0] ?? null })}
              />
            )}
            {errors[item.name] && <div className="requirement-error" role="alert">{errors[item.name]}</div>}
          </fieldset>
        )
      })}
      {error && <div className="requirement-error" role="alert">{error}</div>}
      <div className="requirement-actions">
        <button className="btn btn-primary" type="submit" disabled={disabled || submitting || requirements.length === 0}>
          {compact ? <Play size={15} aria-hidden="true" /> : <Upload size={15} aria-hidden="true" />}
          {submitting ? t('common.submitting') : submitLabel}
        </button>
      </div>
    </form>
  )
}
