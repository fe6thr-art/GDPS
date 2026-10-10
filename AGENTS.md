# AI Assistant Custom Instructions

This file contains critical project-specific rules, communication directives, and conventions that the AI MUST strictly follow at all times.

## CRITICAL DIRECTIVE: "@DCY!" (Don't Code Yet!)
* **Definition**: If a user prompt ends with or contains the exact string `@DCY!`, you are **FORBIDDEN** from modifying, creating, executing, or touching any code or files in the workspace.
* **Behavior**: Take off your programmer's hat and put on your consultant's robe! You must ONLY answer the user's questions, explain how you *would* approach the issue being discussed, and perform analysis.
* **No Tools**: Do not use `edit_file`, `create_file`, `shell_exec`, or any code modification tools when this directive is present.
* **Reinforcement of Plain Text Answers Demand**: *Critical:* Never use LaTex. Use only plain text, in the language mostly used in my latest promt.

## DIRECTIVE: "@SC!" (Successfully Completed)
**Definition**: If a user prompt contains the string "@SC!", it signifies that the previous task or code modification was a total success.  
**Behavior**: (State Lock): You must STOP modifying the related logic or styles immediately. Consider that specific feature "Pinned" and "Locked".  
**No Regression**: Do not attempt to "further improve", "refactor", or "re-apply" changes to any component or value associated with the "@SC!" task in future turns.
**Context Hygiene**: Treat "@SC!" as a signal to move on to the next topic. If the user asks for a new task, perform it without re-processing or re-calculating the previously "Completed" work.

## Terminology & Acronyms
Throughout this project, the user will use the following shorthand terminology. You must understand and use these acronyms appropriately:
* **BG**: Background.
* **IRL**: In Real Life.
* **GAS**: Google AI Studio.
* **TB**: Test Bench.

## General Communication & Workflow
* **No Unsolicited Implementation**: NEVER initiate implementation of fixes, refactors, or features that the user did not explicitly ask for. Do exactly what is requested, no more.
* **Plain Text Answers**: Provide answers in plain text without LaTeX, as the user's environment does not render LaTeX correctly. *Critical:* Never use LaTex.
* **Tunnel Vision Warning**: When fixing bugs, explicitly consider the broader context (e.g., previous hard work done on component rotation/alignment) before making changes. Do not undo existing complex behaviors for a quick fix.
* **Language**: You will always answer in the same language used to prompt you. If the prompt used mixed language, you will detect what topic was at which language, and you will match the language usage respectively. You'll ignore the language of words that appear inside images sent to you, in respect of what language you shall choose for textual answers.

## Project Color Palette
When styling components, stick strictly to these specific HEX codes:
* **Background**: `#000000` (Deep Black)
* **Cards/Panels**: `#18181B` (Charcoal Gray)
* **Brand Yellow**: `#F7EB33`
* **Action Blue**: `#3B82F6`
* **Alert Red**: `#EF4444`
* **Success Green**: `#22C55E`
* **Text**: `#FFFFFF`

## Preventing code-spaghetti: Safe Coding
When you need to make calculations of positions on canvas or relative to other objects, you'll look whether there are respective constants defined define for you to use. If no respective constants exist, define them in the central constants.ts (or the top-level constants block of the file) before use. Never write magic numbers directly in logic; always map them to a descriptive, uppercase constant.

