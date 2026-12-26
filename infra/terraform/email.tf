# Order emails go out through SES SMTP. Add the DNS records from
# `terraform output ses_dns_records` at your DNS host, then request
# production access in the SES console (once per account).

resource "aws_sesv2_email_identity" "domain" {
  email_identity = var.domain
}

resource "aws_sesv2_email_identity_mail_from_attributes" "domain" {
  email_identity         = aws_sesv2_email_identity.domain.email_identity
  mail_from_domain       = "mail.${var.domain}"
  behavior_on_mx_failure = "USE_DEFAULT_VALUE"
}
