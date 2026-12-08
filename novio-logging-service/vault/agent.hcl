vault {
  address = "http://127.0.0.1:8200"
}

listener "tcp" {
  address     = "127.0.0.1:8007"
  tls_disable = true

  telemetry {
    unauthenticated_metrics_access = true
  }
}

telemetry {
  disable_hostname          = true
  prometheus_retention_time = "24h"
}

# Auto-auth using token written by `vault login`
auto_auth {
  method "token_file" {
    config {
      token_file_path = "/Users/apple/.vault-token"
    }
  }
}

template_config {
  exit_on_retry_failure         = false
  static_secret_render_interval = "15s"
  wait {
    min = "3s"
    max = "6s"
  }
}

template {
  source      = "./vault/config.tpl"
  destination = "./generated/config.json"
}
