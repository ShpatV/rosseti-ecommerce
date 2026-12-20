terraform {
  required_version = ">= 1.10"
  required_providers {
    aws    = { source = "hashicorp/aws", version = "~> 6.0" }
    random = { source = "hashicorp/random", version = "~> 3.6" }
    tls    = { source = "hashicorp/tls", version = "~> 4.0" }
    cloudflare = {
      source  = "cloudflare/cloudflare"
      version = "~> 5.30"
    }
  }

  # Bucket comes from ./bootstrap. Pass it at init time:
  #   terraform init -backend-config="bucket=rosseti-tfstate-<account id>"
  backend "s3" {
    key          = "production/terraform.tfstate"
    region       = "eu-central-1"
    encrypt      = true
    use_lockfile = true
  }
}

provider "aws" {
  region              = var.region
  allowed_account_ids = [var.account_id]
  default_tags {
    tags = { Project = "rosseti", Environment = "production", ManagedBy = "terraform" }
  }
}

# Reads CLOUDFLARE_API_TOKEN from the environment (see README "Cloudflare token").
provider "cloudflare" {}
