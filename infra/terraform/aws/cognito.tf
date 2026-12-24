# SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
# Copyright (c) 2026 Nicolás Alejandro García Pasmiño

variable "owner_name" {
  type = string
}

variable "site_url" {
  type        = string
  description = "Public address of the web, without a trailing slash. It goes in the invitation."
}

variable "admin_only_sign_up" {
  type        = bool
  default     = true
  description = "Opening sign-up needs its own ADR (ADR-006)."
}

variable "session_days" {
  type        = number
  default     = 365
  description = "How long someone stays signed in (ADR-013)."
}

resource "aws_cognito_user_pool" "people" {
  name                     = "matias"
  user_pool_tier           = "ESSENTIALS"
  username_attributes      = ["email"]
  auto_verified_attributes = ["email"]
  deletion_protection      = var.allow_destroy ? "INACTIVE" : "ACTIVE"

  admin_create_user_config {
    allow_admin_create_user_only = var.admin_only_sign_up
    invite_message_template {
      email_subject = "Tu cuenta de M.A.T.I.A.S."
      email_message = "Te invitaron a M.A.T.I.A.S. Entra en ${var.site_url}/app/sign-in con {username} y esta contraseña temporal: {####} Al entrar eliges la tuya. Vence en 7 días."
      # Cognito exige el texto aunque nunca se envíen SMS.
      sms_message = "{username} {####}"
    }
  }

  # El correo anterior vale hasta que la persona verifique el nuevo.
  user_attribute_update_settings {
    attributes_require_verification_before_update = ["email"]
  }

  verification_message_template {
    default_email_option = "CONFIRM_WITH_CODE"
    email_subject        = "Tu código de M.A.T.I.A.S."
    email_message        = "Tu código es {####}. Si no lo pediste, no hagas nada."
  }

  account_recovery_setting {
    recovery_mechanism {
      name     = "verified_email"
      priority = 1
    }
  }

  password_policy {
    minimum_length                   = 8
    require_lowercase                = true
    require_uppercase                = true
    require_numbers                  = true
    require_symbols                  = true
    temporary_password_validity_days = 7
  }
}

resource "aws_cognito_user_pool_client" "web" {
  name         = "web"
  user_pool_id = aws_cognito_user_pool.people.id

  # Un cliente público no guarda secretos. Con rotación, Cognito no admite ALLOW_REFRESH_TOKEN_AUTH.
  generate_secret               = false
  explicit_auth_flows           = ["ALLOW_USER_PASSWORD_AUTH"]
  prevent_user_existence_errors = "ENABLED"
  enable_token_revocation       = true
  # Cada quien cambia solo su correo: el nombre vive en nuestra base.
  read_attributes  = ["email", "email_verified", "name"]
  write_attributes = ["email"]

  access_token_validity  = 60
  id_token_validity      = 60
  refresh_token_validity = var.session_days
  token_validity_units {
    access_token  = "minutes"
    id_token      = "minutes"
    refresh_token = "days"
  }
  refresh_token_rotation {
    feature                    = "ENABLED"
    retry_grace_period_seconds = 60
  }
}

resource "aws_cognito_user_group" "admin" {
  name         = "admin"
  user_pool_id = aws_cognito_user_pool.people.id
}

# La primera cuenta. Las demás las invita un admin desde la app.
resource "aws_cognito_user" "owner" {
  user_pool_id             = aws_cognito_user_pool.people.id
  username                 = var.owner_email
  desired_delivery_mediums = ["EMAIL"]
  attributes = {
    email          = var.owner_email
    email_verified = "true"
    name           = var.owner_name
  }
}

resource "aws_cognito_user_in_group" "owner_is_admin" {
  user_pool_id = aws_cognito_user_pool.people.id
  group_name   = aws_cognito_user_group.admin.name
  username     = aws_cognito_user.owner.username
}

# Lo único que la API puede hacer en Cognito. Se une al rol de la Lambda cuando exista.
data "aws_iam_policy_document" "manage_accounts" {
  statement {
    actions = [
      "cognito-idp:AdminCreateUser", "cognito-idp:AdminGetUser", "cognito-idp:AdminDeleteUser",
      "cognito-idp:AdminEnableUser", "cognito-idp:AdminDisableUser", "cognito-idp:AdminUserGlobalSignOut",
      "cognito-idp:AdminAddUserToGroup", "cognito-idp:AdminRemoveUserFromGroup", "cognito-idp:AdminListGroupsForUser",
      "cognito-idp:ListUsers", "cognito-idp:ListUsersInGroup",
    ]
    resources = [aws_cognito_user_pool.people.arn]
  }
}

resource "aws_iam_policy" "manage_accounts" {
  name   = "matias-manage-accounts"
  policy = data.aws_iam_policy_document.manage_accounts.json
}

output "api_environment" {
  description = "Variables of the API."
  value = {
    MATIAS_COGNITO_USER_POOL_ID = aws_cognito_user_pool.people.id
    MATIAS_CLIENT_ID            = aws_cognito_user_pool_client.web.id
    MATIAS_ISSUER_URI           = "https://cognito-idp.${var.region}.amazonaws.com/${aws_cognito_user_pool.people.id}"
  }
}

output "web_environment" {
  description = "Variables of the web build."
  value = {
    NEXT_PUBLIC_AUTH_URL       = "https://cognito-idp.${var.region}.amazonaws.com/"
    NEXT_PUBLIC_AUTH_CLIENT_ID = aws_cognito_user_pool_client.web.id
  }
}
