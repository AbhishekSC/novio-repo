{{ with secret "secret/data/dev/logging-service" -}}
{
  "__VAULT_VERSION": "{{ .Data.metadata.version }}"{{ range $key, $value := .Data.data }},
  "{{ $key }}": {{ $value | toJSON }}{{ end }}
}
{{- end }}
