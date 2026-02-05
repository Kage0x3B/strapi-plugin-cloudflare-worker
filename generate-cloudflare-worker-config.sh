#!/bin/bash
set -e

# Colors
GREEN='\033[0;32m'
RED='\033[0;31m'
CYAN='\033[0;36m'
BOLD='\033[1m'
RESET='\033[0m'

# Helper functions
error() { echo -e "${RED}✗ $1${RESET}" >&2; exit 1; }
success() { echo -e "${GREEN}✓ $1${RESET}"; }
info() { echo -e "${CYAN}$1${RESET}"; }
header() { echo -e "\n${BOLD}$1${RESET}\n"; }

check_dependencies() {
    local missing=()

    if ! command -v curl &> /dev/null; then
        missing+=("curl")
    fi

    if ! command -v jq &> /dev/null; then
        missing+=("jq")
    fi

    if [ ${#missing[@]} -gt 0 ]; then
        error "Missing required dependencies: ${missing[*]}

Install them using:
  Ubuntu/Debian: sudo apt install ${missing[*]}
  macOS: brew install ${missing[*]}
  Arch: sudo pacman -S ${missing[*]}"
    fi

    success "All dependencies found"
}

has_fzf() {
    command -v fzf &> /dev/null
}

verify_token() {
    info "Verifying API token..."

    # Try user-level token verification first (required for this plugin)
    local response
    response=$(curl -s "https://api.cloudflare.com/client/v4/user/tokens/verify" \
        -H "Authorization: Bearer $CF_API_TOKEN")

    local status
    status=$(echo "$response" | jq -r '.result.status // empty')

    if [ "$status" = "active" ]; then
        success "API token is valid"
        return
    fi

    # Check if it's a valid account token (which won't work for this plugin)
    response=$(curl -s "https://api.cloudflare.com/client/v4/accounts/$CF_ACCOUNT_ID/tokens/verify" \
        -H "Authorization: Bearer $CF_API_TOKEN")

    status=$(echo "$response" | jq -r '.result.status // empty')

    if [ "$status" = "active" ]; then
        error "This is a valid account API token, but this script and the plugin require a user API token.

Please create a user API token at https://dash.cloudflare.com/profile/api-tokens with the following permissions:
  - Workers Builds Configuration: Edit
  - Workers Scripts: Read (only required for this script)"
    fi

    local err_msg
    err_msg=$(echo "$response" | jq -r '.errors[0].message // "Unknown error"')
    error "API token verification failed: $err_msg

Make sure you have a user API token (not an account token) with the following permissions:
  - Workers Builds Configuration: Edit
  - Workers Scripts: Read (only required for this script)

Create one at https://dash.cloudflare.com/profile/api-tokens"
}

fetch_workers() {
    info "Fetching Workers..."

    WORKERS_RESPONSE=$(curl -s "https://api.cloudflare.com/client/v4/accounts/$CF_ACCOUNT_ID/workers/scripts" \
        -H "Authorization: Bearer $CF_API_TOKEN")

    local is_success
    is_success=$(echo "$WORKERS_RESPONSE" | jq -r '.success')

    if [ "$is_success" != "true" ]; then
        local err_msg
        err_msg=$(echo "$WORKERS_RESPONSE" | jq -r '.errors[0].message // "Unknown error"')
        error "Failed to fetch Workers: $err_msg"
    fi

    WORKERS_COUNT=$(echo "$WORKERS_RESPONSE" | jq '.result | length')

    if [ "$WORKERS_COUNT" -eq 0 ]; then
        error "No Workers found in this account"
    fi

    success "Found $WORKERS_COUNT Worker(s)"

    if [ "$WORKERS_COUNT" -ge 30 ]; then
        info "Note: Only the 30 most recent Workers are shown."
    fi
}

select_worker() {
    header "Select a Worker"

    # Build list of workers: "name (script_id)"
    WORKERS_LIST=$(echo "$WORKERS_RESPONSE" | jq -r '.result[] | "\(.id) (\(.tag // "no-script-id"))"')

    local worker_index

    if has_fzf; then
        SELECTED_WORKER=$(echo "$WORKERS_LIST" | fzf --prompt="Select Worker: " --height=10 --border)

        if [ -z "$SELECTED_WORKER" ]; then
            error "No Worker selected"
        fi

        # Find the index of the selected worker
        worker_index=$(echo "$WORKERS_LIST" | grep -n "^${SELECTED_WORKER}$" | cut -d: -f1)
        worker_index=$((worker_index - 1))
    else
        # Numbered list fallback
        echo "$WORKERS_LIST" | nl -w2 -s') '
        echo

        local choice
        read -p "Enter number (1-$WORKERS_COUNT): " choice < /dev/tty

        if ! [[ "$choice" =~ ^[0-9]+$ ]] || [ "$choice" -lt 1 ] || [ "$choice" -gt "$WORKERS_COUNT" ]; then
            error "Invalid selection"
        fi

        SELECTED_WORKER=$(echo "$WORKERS_LIST" | sed -n "${choice}p")
        worker_index=$((choice - 1))
    fi

    # Extract full worker data from original response
    WORKER_DATA=$(echo "$WORKERS_RESPONSE" | jq ".result[$worker_index]")
    WORKER_NAME=$(echo "$WORKER_DATA" | jq -r '.id')
    SCRIPT_ID=$(echo "$WORKER_DATA" | jq -r '.tag // empty')

    if [ -z "$SCRIPT_ID" ]; then
        error "Worker '$WORKER_NAME' has no script_id (tag). Cannot fetch triggers."
    fi

    success "Selected: $WORKER_NAME (script_id: $SCRIPT_ID)"
}

fetch_triggers() {
    info "Fetching triggers for $WORKER_NAME (script_id: $SCRIPT_ID)..."

    TRIGGERS_RESPONSE=$(curl -s "https://api.cloudflare.com/client/v4/accounts/$CF_ACCOUNT_ID/builds/workers/$SCRIPT_ID/triggers" \
        -H "Authorization: Bearer $CF_API_TOKEN")

    local is_success
    is_success=$(echo "$TRIGGERS_RESPONSE" | jq -r '.success')

    if [ "$is_success" != "true" ]; then
        local err_msg
        err_msg=$(echo "$TRIGGERS_RESPONSE" | jq -r '.errors[0].message // "Unknown error"')
        error "Failed to fetch triggers: $err_msg"
    fi

    TRIGGERS_COUNT=$(echo "$TRIGGERS_RESPONSE" | jq '.result | length')

    if [ "$TRIGGERS_COUNT" -eq 0 ]; then
        error "No triggers found for Worker '$WORKER_NAME'. Make sure you have a build trigger configured in Cloudflare Dashboard > Workers & Pages > $WORKER_NAME > Settings > Builds > Build configuration."
    fi

    success "Found $TRIGGERS_COUNT trigger(s)"
}

select_trigger() {
    header "Select a Trigger"

    # Build list of triggers: "trigger_name (branch)"
    TRIGGERS_LIST=$(echo "$TRIGGERS_RESPONSE" | jq -r '.result[] | "\(.trigger_name) [branch: \(.branch_includes[0] // "any")]"')

    if has_fzf; then
        SELECTED_TRIGGER=$(echo "$TRIGGERS_LIST" | fzf --prompt="Select Trigger: " --height=10 --border)

        if [ -z "$SELECTED_TRIGGER" ]; then
            error "No trigger selected"
        fi

        TRIGGER_INDEX=$(echo "$TRIGGERS_LIST" | grep -n "^${SELECTED_TRIGGER}$" | cut -d: -f1)
        TRIGGER_INDEX=$((TRIGGER_INDEX - 1))
    else
        # Numbered list fallback
        echo "$TRIGGERS_LIST" | nl -w2 -s') '
        echo

        local choice
        read -p "Enter number (1-$TRIGGERS_COUNT): " choice < /dev/tty

        if ! [[ "$choice" =~ ^[0-9]+$ ]] || [ "$choice" -lt 1 ] || [ "$choice" -gt "$TRIGGERS_COUNT" ]; then
            error "Invalid selection"
        fi

        SELECTED_TRIGGER=$(echo "$TRIGGERS_LIST" | sed -n "${choice}p")
        TRIGGER_INDEX=$((choice - 1))
    fi

    # Extract trigger data
    TRIGGER_DATA=$(echo "$TRIGGERS_RESPONSE" | jq ".result[$TRIGGER_INDEX]")
    TRIGGER_NAME=$(echo "$TRIGGER_DATA" | jq -r '.trigger_name')
    TRIGGER_UUID=$(echo "$TRIGGER_DATA" | jq -r '.trigger_uuid')
    TRIGGER_BRANCH=$(echo "$TRIGGER_DATA" | jq -r '.branch_includes[0] // "any"')

    success "Selected: $SELECTED_TRIGGER"
}

output_config() {
    header "Instance config for '$WORKER_NAME'"

    cat <<EOF
{
  name: "$WORKER_NAME",
  type: "worker",
  triggerUuid: "$TRIGGER_UUID",
  branch: "$TRIGGER_BRANCH",
}
EOF

    echo
    info "Add this to the 'instances' array in your Strapi plugin configuration."
    info "Make sure 'accountId' and 'apiToken' are set at the top level of the plugin config (use environment variables to keep them safe)."
}

# Main flow
header "Cloudflare Worker Configuration"

check_dependencies

echo
read -p "Cloudflare Account ID: " CF_ACCOUNT_ID < /dev/tty
read -p "Cloudflare API Token: " CF_API_TOKEN < /dev/tty
echo
echo

if [ -z "$CF_ACCOUNT_ID" ] || [ -z "$CF_API_TOKEN" ]; then
    error "Account ID and API Token are required"
fi

verify_token
fetch_workers
select_worker
fetch_triggers
select_trigger
output_config
