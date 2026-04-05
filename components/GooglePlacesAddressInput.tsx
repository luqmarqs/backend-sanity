import {useEffect, useMemo, useRef, useState} from 'react'
import {set, StringInputProps, unset} from 'sanity'
import {Button, Card, Stack, Text, TextInput} from '@sanity/ui'

type Suggestion = {
  text: string
}

function getApiKey(): string {
  const fromProcess =
    typeof process !== 'undefined' ? process.env?.SANITY_STUDIO_GOOGLE_MAPS_API_KEY || '' : ''
  const fromImportMeta =
    typeof import.meta !== 'undefined'
      ? ((import.meta as {env?: Record<string, string>}).env?.SANITY_STUDIO_GOOGLE_MAPS_API_KEY ?? '')
      : ''
  return fromProcess || fromImportMeta
}

async function fetchSuggestions(
  input: string,
  apiKey: string,
  signal: AbortSignal,
): Promise<Suggestion[]> {
  const response = await fetch('https://places.googleapis.com/v1/places:autocomplete', {
    method: 'POST',
    signal,
    headers: {
      'Content-Type': 'application/json',
      'X-Goog-Api-Key': apiKey,
      'X-Goog-FieldMask': 'suggestions.placePrediction.text.text',
    },
    body: JSON.stringify({
      input,
      languageCode: 'pt-BR',
      regionCode: 'BR',
    }),
  })

  if (!response.ok) {
    const details = await response.text()
    throw new Error(`Google Places API error: ${response.status} ${details}`)
  }

  const payload = (await response.json()) as {
    suggestions?: Array<{placePrediction?: {text?: {text?: string}}}>
  }

  return (payload.suggestions || [])
    .map((item) => item.placePrediction?.text?.text || '')
    .filter(Boolean)
    .map((text) => ({text}))
}

export function GooglePlacesAddressInput(props: StringInputProps) {
  const {value, onChange, elementProps} = props
  const [suggestions, setSuggestions] = useState<Suggestion[]>([])
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  const apiKey = useMemo(() => getApiKey(), [])
  const justSelectedRef = useRef(false)
  const abortRef = useRef<AbortController | null>(null)

  useEffect(() => {
    if (justSelectedRef.current) {
      justSelectedRef.current = false
      return
    }

    const raw = value || ''
    const query = raw.trim()

    if (!query || query.length < 3) {
      setSuggestions([])
      setIsLoading(false)
      setErrorMessage(null)
      return
    }

    if (!apiKey) {
      setSuggestions([])
      setIsLoading(false)
      setErrorMessage('Chave SANITY_STUDIO_GOOGLE_MAPS_API_KEY não configurada')
      return
    }

    const timeoutId = window.setTimeout(async () => {
      abortRef.current?.abort()
      const controller = new AbortController()
      abortRef.current = controller

      try {
        setIsLoading(true)
        setErrorMessage(null)
        const nextSuggestions = await fetchSuggestions(query, apiKey, controller.signal)
        setSuggestions(nextSuggestions)
      } catch (err) {
        if (err instanceof Error && err.name === 'AbortError') return
        setSuggestions([])
        setErrorMessage(err instanceof Error ? err.message : 'Falha ao buscar sugestões')
      } finally {
        setIsLoading(false)
      }
    }, 300)

    return () => {
      window.clearTimeout(timeoutId)
      abortRef.current?.abort()
    }
  }, [apiKey, value])

  return (
    <Stack space={2}>
      <TextInput
        {...elementProps}
        autoComplete="off"
        value={value || ''}
        onChange={(event) => {
          const nextValue = event.currentTarget.value
          onChange(nextValue ? set(nextValue) : unset())
        }}
        placeholder="Digite para buscar endereço"
      />

      {isLoading && (
        <Text size={1} style={{color: '#f706a7'}}>
          Buscando sugestões...
        </Text>
      )}

      {errorMessage && (
        <Text size={1} style={{color: '#f706a7'}}>
          {errorMessage}
        </Text>
      )}

      {suggestions.length > 0 && (
        <Card radius={2} shadow={1} padding={2} style={{borderTop: '2px solid #f706a7'}}>
          <Stack space={1}>
            {suggestions.slice(0, 6).map((suggestion) => (
              <Button
                key={suggestion.text}
                mode="ghost"
                text={suggestion.text}
                style={{justifyContent: 'flex-start', textAlign: 'left'}}
                onClick={() => {
                  justSelectedRef.current = true
                  onChange(set(suggestion.text))
                  setSuggestions([])
                }}
              />
            ))}
          </Stack>
          <Text
            size={0}
            muted
            style={{display: 'block', textAlign: 'right', marginTop: '6px', paddingRight: '4px'}}
          >
            Powered by Google
          </Text>
        </Card>
      )}
    </Stack>
  )
}
