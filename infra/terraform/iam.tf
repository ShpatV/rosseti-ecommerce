# The server is not an EC2 instance, so it cannot assume an IAM role.
# It gets one narrowly scoped key: upload photos, write backups, send mail.

resource "aws_iam_user" "app" {
  name = "rosseti-shop-server"
}

data "aws_iam_policy_document" "app" {
  statement {
    sid       = "UploadProductPhotos"
    actions   = ["s3:PutObject"]
    resources = ["${aws_s3_bucket.media.arn}/*"]
  }

  statement {
    sid       = "WriteDatabaseBackups"
    actions   = ["s3:PutObject"]
    resources = ["${aws_s3_bucket.backups.arn}/*"]
  }

  statement {
    sid       = "SendOrderEmails"
    actions   = ["ses:SendRawEmail"]
    resources = ["*"]
    condition {
      test     = "StringLike"
      variable = "ses:FromAddress"
      values   = ["*@${var.domain}"]
    }
  }
}

resource "aws_iam_user_policy" "app" {
  name   = "rosseti-shop-server"
  user   = aws_iam_user.app.name
  policy = data.aws_iam_policy_document.app.json
}

# Rotate: terraform apply -replace=aws_iam_access_key.app, then redeploy .env.
resource "aws_iam_access_key" "app" {
  user = aws_iam_user.app.name
}
