variable "region" {
  description = "Main region: storage, streaming, compute and the app"
  type        = string
  default     = "af-south-1"
}

variable "iot_region" {
  description = "Nearest region with AWS IoT Core (it is not offered in af-south-1)"
  type        = string
  default     = "eu-west-1"
}

variable "zones" {
  description = "Accra pilot zones; each gets one edge gateway (an IoT thing with its own certificate)"
  type        = map(string)
  default = {
    circle     = "Kwame Nkrumah Circle"
    makola     = "Makola Market"
    east_legon = "East Legon"
    osu        = "Osu Oxford Street"
    madina     = "Madina Zongo Junction"
    spintex    = "Spintex Road"
    airport    = "Tetteh Quarshie / Airport"
    tema       = "Tema Motorway / Harbour"
  }
}

variable "kinesis_shards" {
  description = "Shards on the telemetry stream. One shard takes 1,000 records/s, far above the simulator's rate"
  type        = number
  default     = 1
}

variable "raw_retention_days" {
  description = "Days raw readings stay in the data lake before they expire"
  type        = number
  default     = 90
}

variable "budget_limit_usd" {
  description = "Monthly budget for resources tagged Project=smartcity-accra"
  type        = number
  default     = 60
}

variable "budget_emails" {
  description = "Who gets budget alerts (set in terraform.tfvars, not committed)"
  type        = list(string)
  default     = []
}

variable "vpc_cidr" {
  description = "Address range of the project network"
  type        = string
  default     = "10.40.0.0/16"
}

variable "nat_instance_type" {
  description = "fck-nat instance (outbound internet for private subnets)"
  type        = string
  default     = "t4g.nano"
}

variable "app_instance_type" {
  description = "App server: API, frontend and the front proxy for production (:80) and staging (:8081)"
  type        = string
  default     = "t4g.small"
}

variable "asg_min_size" {
  description = "Fewest production servers behind the load balancer"
  type        = number
  default     = 1
}

variable "asg_max_size" {
  description = "Most production servers the Auto Scaling group may run"
  type        = number
  default     = 4
}

variable "asg_cpu_target" {
  description = "Average CPU % the production group aims for; it adds servers above this and removes them well below"
  type        = number
  default     = 50
}

variable "production_image_tag" {
  description = "Release (git commit) the first production servers run. Only used when the group is created; the Deploy workflow keeps it current after that"
  type        = string
  default     = ""
}

variable "production_sticky_sessions" {
  description = "Keep each browser on one production server (the city simulator lives in each API's memory)"
  type        = bool
  default     = true
}

variable "db_instance_class" {
  description = "PostgreSQL instance class"
  type        = string
  default     = "db.t4g.micro"
}

variable "github_sub_prefix" {
  description = "Immutable OIDC subject prefix for the repo (gh api repos/<repo>/actions/oidc/customization/sub)"
  type        = string
  default     = "repo:ASU-MICS-2028@326597623/cc-group-1-prosit-3@1452234171"
}

variable "github_repo" {
  description = "Repository allowed to deploy through the GitHub OIDC role"
  type        = string
  default     = "ASU-MICS-2028/cc-group-1-prosit-3"
}
