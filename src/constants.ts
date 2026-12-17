/**
 * Color Palette and Theme Constants
 * Background: #000000 (Deep Black)
 * Cards/Panels: #18181B (Charcoal Gray)
 * Brand Yellow: #F7EB33
 * Action Blue: #3B82F6
 * Alert Red: #EF4444
 * Success Green: #22C55E
 * Text: #FFFFFF
 */

export const COLOR_BG = '#000000';
export const COLOR_MODAL_BG = '#0A0A0C';     // Theme Dark Black for Modals
export const COLOR_PANEL = '#18181B';
export const COLOR_PANEL_ALT = '#27272A';
export const COLOR_BRAND_YELLOW = '#F7EB33';
export const COLOR_ACTION_BLUE = '#3B82F6';
export const COLOR_ALERT_RED = '#EF4444';
export const COLOR_SUCCESS_GREEN = '#22C55E';
export const COLOR_TEXT = '#FFFFFF';
export const COLOR_TEXT_MUTED = '#A1A1AA';
export const COLOR_BORDER = '#27272A';

// Timing and Interaction Constants
export const AUTO_REFRESH_COOLDOWN_MS = 30000; // 30s minimum interval for auto-refresh on window focus
export const MIN_BLUR_DURATION_MS = 5000;      // Must be away from window for at least 5s to trigger auto-refresh
export const CHEVRON_HIT_PADDING_PX = 4;       // 30% expansion hit zone around collapsible arrows

// Custom Left Scrollbar Constants
export const SCROLLBAR_TRACK_WIDTH_PX = 0.5;       // Half the width of 1px chevron tree vertical lines
export const SCROLLBAR_THUMB_WIDTH_PX = 3;         // Width of the blue scroller handle obscuring the yellow line
export const SCROLLBAR_THUMB_MIN_HEIGHT_PX = 36;   // Minimum height of the blue handle on tall windows / long lists
export const SCROLLBAR_HIT_AREA_WIDTH_PX = 24;     // Interactive pointer/touch width around the thin line
export const SCROLLBAR_THUMB_HIT_WIDTH_PX = 24;    // Horizontal grab tolerance around the blue scroller handle

