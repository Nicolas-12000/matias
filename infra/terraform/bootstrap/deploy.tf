# SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
# Copyright (c) 2026 Nicolás Alejandro García Pasmiño

# GitHub Actions entra sin llaves guardadas, y solo desde el ambiente "production" de este repositorio.
variable "github_repository" {
  type        = string
  description = "owner@owner-id/name@repository-id: repositories created after 2026-07-15 sign in with the ids."
  validation {
    condition     = can(regex("^[^/@]+@[0-9]+/[^/@]+@[0-9]+$", var.github_repository))
    error_message = "Use owner@owner-id/name@repository-id."
  }
}

resource "aws_iam_openid_connect_provider" "github" {
  url            = "https://token.actions.githubusercontent.com"
  client_id_list = ["sts.amazonaws.com"]
}

data "aws_iam_policy_document" "deploy_assume" {
  statement {
    actions = ["sts:AssumeRoleWithWebIdentity"]
    principals {
      type        = "Federated"
      identifiers = [aws_iam_openid_connect_provider.github.arn]
    }
    condition {
      test     = "StringEquals"
      variable = "token.actions.githubusercontent.com:aud"
      values   = ["sts.amazonaws.com"]
    }
    condition {
      test     = "StringEquals"
      variable = "token.actions.githubusercontent.com:sub"
      values   = ["repo:${var.github_repository}:environment:production"]
    }
  }
}

resource "aws_iam_role" "deploy" {
  name               = "matias-deploy"
  assume_role_policy = data.aws_iam_policy_document.deploy_assume.json
}

# Solo los servicios de ADR-002: con este rol no hay servidores, redes, S3 ni bases que cobren encendidos.
data "aws_iam_policy_document" "deploy" {
  statement {
    actions = [
      "lambda:*", "dsql:*", "cognito-idp:*", "scheduler:*", "sns:*", "logs:*",
      "cloudwatch:*Alarm*", "cloudwatch:ListTagsForResource", "cloudwatch:TagResource",
    ]
    resources = ["*"]
    condition {
      test     = "StringEquals"
      variable = "aws:RequestedRegion"
      values   = [var.region]
    }
  }
  # Publica versiones del sitio; crear o borrar la app queda para el dueño.
  statement {
    actions   = ["amplifygen3:CreateDeployment"]
    resources = ["arn:aws:amplifygen3:${var.region}:${var.account_id}:app/matias*"]
  }
  statement {
    actions   = ["amplifygen3:CreateSourceUpload", "amplifygen3:Get*", "amplifygen3:List*"]
    resources = ["*"]
    condition {
      test     = "StringEquals"
      variable = "aws:RequestedRegion"
      values   = [var.region]
    }
  }
  # DSQL crea su propio rol con el primer clúster de la cuenta.
  statement {
    actions   = ["iam:CreateServiceLinkedRole"]
    resources = ["*"]
    condition {
      test     = "StringEquals"
      variable = "iam:AWSServiceName"
      values   = ["dsql.amazonaws.com"]
    }
  }
  statement {
    actions   = ["budgets:*"]
    resources = ["arn:aws:budgets::${var.account_id}:budget/matias-*"]
  }
  statement {
    actions = [
      "iam:GetRole", "iam:CreateRole", "iam:DeleteRole", "iam:UpdateAssumeRolePolicy", "iam:TagRole", "iam:UntagRole",
      "iam:ListRolePolicies", "iam:ListAttachedRolePolicies", "iam:ListInstanceProfilesForRole",
      "iam:GetRolePolicy", "iam:PutRolePolicy", "iam:DeleteRolePolicy", "iam:AttachRolePolicy", "iam:DetachRolePolicy",
      "iam:GetPolicy", "iam:GetPolicyVersion", "iam:ListPolicyVersions", "iam:CreatePolicy", "iam:DeletePolicy",
      "iam:CreatePolicyVersion", "iam:DeletePolicyVersion", "iam:TagPolicy",
    ]
    resources = [
      for name in ["role/matias-api", "role/matias-jobs", "role/matias-scheduler", "policy/matias-manage-accounts"] :
      "arn:aws:iam::${var.account_id}:${name}"
    ]
  }
  statement {
    actions   = ["iam:PassRole"]
    resources = [for name in ["api", "jobs", "scheduler"] : "arn:aws:iam::${var.account_id}:role/matias-${name}"]
    condition {
      test     = "StringEquals"
      variable = "iam:PassedToService"
      values   = ["lambda.amazonaws.com", "scheduler.amazonaws.com"]
    }
  }
}

resource "aws_iam_role_policy" "deploy" {
  role   = aws_iam_role.deploy.id
  policy = data.aws_iam_policy_document.deploy.json
}

output "deploy_role_arn" {
  value = aws_iam_role.deploy.arn
}
