#!/usr/bin/env bash
# Run as a repository administrator with gh authenticated. No secrets in arguments.
set -euo pipefail
repo=mike840609/knowledge-hub
description='A self-hosted Markdown knowledge base with Notion-style editing, Obsidian-style backlinks, and built-in AI agent workflows.'
topics=(
  knowledge-management knowledge-base note-taking markdown markdown-editor
  self-hosted personal-knowledge-management pkm wiki second-brain
  notion-alternative obsidian-alternative knowledge-graph backlinks
  ai-agents claude-code nextjs typescript opencode llm-wiki
)
if [[ ${1:-} != --apply ]]; then
  printf 'About: %s\nEnable Discussions\nTopics: %s\nRun with --apply to update %s.\n' "$description" "${topics[*]}" "$repo"
  exit 0
fi
# The topics endpoint replaces the entire list. Never silently drop a new topic.
existing=$(gh api "repos/$repo/topics" --jq '.names[]')
while read -r topic; do
  if [[ -n "$topic" && " ${topics[*]} " != *" $topic "* ]]; then
    echo "Review existing topic before replacing the list: $topic" >&2
    exit 1
  fi
done <<< "$existing"
args=()
for topic in "${topics[@]}"; do args+=(-f "names[]=$topic"); done
gh api -X PUT "repos/$repo/topics" "${args[@]}" --jq '.names'
gh api -X PATCH "repos/$repo" -f description="$description" -F has_discussions=true --jq '{description,has_discussions}'
