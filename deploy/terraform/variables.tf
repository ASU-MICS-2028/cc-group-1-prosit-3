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
