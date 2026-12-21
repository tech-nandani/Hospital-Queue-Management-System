import React from 'react';
import { AlertTriangle, CheckCircle2, Info, Sparkles } from 'lucide-react';

export interface AiFormattedResponseProps {
  text: string;
  bulletPoints?: string[];
  guidanceTitle?: string;
  isEmergency?: boolean;
  variant?: 'obsidian' | 'light';
  compact?: boolean;
}

type ParsedBlock =
  | { type: 'heading'; text: string }
  | { type: 'paragraph'; text: string }
  | { type: 'ordered'; items: { num: string; text: string }[] }
  | { type: 'bullets'; items: string[] }
  | { type: 'callout'; tone: 'amber' | 'rose'; label: string; text: string };

const INLINE_TOKEN_RE = /(\*\*[^*]+\*\*|`[^`]+`)/g;

/**
 * Converts inline Markdown bold (`**text**`) and code (`` `text` ``) tokens into
 * styled React elements without exposing literal asterisk/backtick markers.
 */
export function renderFormattedInline(
  raw: string,
  variant: 'obsidian' | 'light' = 'obsidian',
): React.ReactNode {
  if (!raw) return null;
  const parts = raw.split(INLINE_TOKEN_RE);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      const inner = part.slice(2, -2);
      return (
        <strong
          key={idx}
          className={
            variant === 'obsidian'
              ? 'font-bold text-[#0F766E] dark:text-teal-200'
              : 'font-bold text-[#0F2438]'
          }
        >
          {inner}
        </strong>
      );
    }
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      const inner = part.slice(1, -1);
      return (
        <code
          key={idx}
          className={
            variant === 'obsidian'
              ? 'rounded-md border border-[#0F766E]/25 bg-[#0F766E]/10 px-1.5 py-0.5 font-mono text-[0.9em] text-[#0F766E] dark:border-teal-400/25 dark:bg-teal-500/15 dark:text-teal-200'
              : 'rounded-md bg-slate-100 px-1.5 py-0.5 font-mono text-[0.9em] text-[#0F766E]'
          }
        >
          {inner}
        </code>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

function normalizeComparisonKey(line: string): string {
  return line
    .replace(/^(?:[•\-*]\s*|\d+[.)]\s*)/, '')
    .replace(/\*\*/g, '')
    .trim()
    .toLowerCase();
}

function splitKeyValueItem(raw: string): { key: string; value: string } | null {
  const clean = raw.replace(/^(?:[•\-*]\s*)/, '').trim();
  const match = clean.match(/^([A-Za-z][A-Za-z0-9\s/&()-]{1,34}):\s+(.+)$/);
  if (!match) return null;
  return { key: match[1].trim(), value: match[2].trim() };
}

function parseAiBlocks(rawText: string): {
  blocks: ParsedBlock[];
  inlineKeys: Set<string>;
} {
  const lines = (rawText || '').replace(/\r\n/g, '\n').split('\n');
  const blocks: ParsedBlock[] = [];
  const inlineKeys = new Set<string>();

  let i = 0;
  while (i < lines.length) {
    const line = lines[i].trim();
    if (!line) {
      i += 1;
      continue;
    }

    // Markdown heading (`### Heading` / `## Heading`)
    const mdHeading = line.match(/^#{1,3}\s+(.+)$/);
    if (mdHeading) {
      blocks.push({ type: 'heading', text: mdHeading[1].trim() });
      i += 1;
      continue;
    }

    // Disclaimer / Urgent critical notice callouts
    const calloutMatch = line.match(/^(Disclaimer|Note|Important|CRITICAL)\s*:\s*(.+)$/i);
    if (calloutMatch) {
      const label = calloutMatch[1].trim();
      const tone = label.toUpperCase() === 'CRITICAL' ? 'rose' : 'amber';
      blocks.push({ type: 'callout', tone, label, text: calloutMatch[2].trim() });
      i += 1;
      continue;
    }

    // Ordered list (`1. Step...`, `2) Step...`)
    if (/^\d+[.)]\s+/.test(line)) {
      const items: { num: string; text: string }[] = [];
      while (i < lines.length) {
        const cur = lines[i].trim();
        const m = cur.match(/^(\d+)[.)]\s+(.+)$/);
        if (!m) break;
        items.push({ num: m[1], text: m[2].trim() });
        inlineKeys.add(normalizeComparisonKey(m[2]));
        i += 1;
      }
      blocks.push({ type: 'ordered', items });
      continue;
    }

    // Bulleted list (`• Item`, `- Item`, `* Item`)
    if (/^(?:•|-|\*(?!\*))\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length) {
        const cur = lines[i].trim();
        const m = cur.match(/^(?:•|-|\*(?!\*))\s+(.+)$/);
        if (!m) break;
        items.push(m[1].trim());
        inlineKeys.add(normalizeComparisonKey(m[1]));
        i += 1;
      }
      blocks.push({ type: 'bullets', items });
      continue;
    }

    // Short heading line ending with ":" right before a list inside text
    const nextNonEmpty = lines.slice(i + 1).find((l) => l.trim().length > 0)?.trim() || '';
    const nextIsList =
      /^(?:\d+[.)]\s+|(?:•|-|\*(?!\*))\s+)/.test(nextNonEmpty);
    if (nextIsList && line.endsWith(':') && line.length <= 120) {
      blocks.push({ type: 'heading', text: line.slice(0, -1).trim() });
      i += 1;
      continue;
    }

    // Collect contiguous paragraph lines until blank line or structural block
    const paraLines: string[] = [line];
    i += 1;
    while (i < lines.length) {
      const cur = lines[i].trim();
      if (
        !cur ||
        /^#{1,3}\s+/.test(cur) ||
        /^\d+[.)]\s+/.test(cur) ||
        /^(?:•|-|\*(?!\*))\s+/.test(cur) ||
        /^(Disclaimer|Note|Important|CRITICAL)\s*:/i.test(cur)
      ) {
        break;
      }
      paraLines.push(cur);
      i += 1;
    }
    blocks.push({ type: 'paragraph', text: paraLines.join(' ') });
  }

  return { blocks, inlineKeys };
}

export function formatTriageSourceBadge(source?: string | null): string | null {
  if (!source) return null;
  const map: Record<string, string> = {
    ml_nlp_classifier: 'ML Triage Classifier',
    clinical_context_rule: 'Clinical Protocol',
    clinical_summary: 'Patient Record Summary',
    staff_analytics: 'Practice Analytics AI',
    staff_schedule: 'Schedule Assistant',
    clinical_rule: 'CareFlow Triage',
  };
  return map[source] || source.replace(/_/g, ' ');
}

export const AiFormattedResponse: React.FC<AiFormattedResponseProps> = ({
  text,
  bulletPoints = [],
  guidanceTitle,
  isEmergency = false,
  variant = 'obsidian',
  compact = false,
}) => {
  const { blocks, inlineKeys } = parseAiBlocks(text);

  // Deduplicate structured bulletPoints if the exact same bullets already appear inline in `text`
  const cleanedBullets = bulletPoints
    .map((b) => b.replace(/^(?:[•\-*]\s*)/, '').trim())
    .filter((b) => b.length > 0 && !inlineKeys.has(normalizeComparisonKey(b)));

  const resolvedTitle =
    guidanceTitle ||
    (isEmergency ? 'Immediate Safety Protocol' : 'Recommended Next Steps');

  const isObsidian = variant === 'obsidian';

  return (
    <div className={compact ? 'space-y-2.5' : 'space-y-3.5'}>
      {blocks.map((block, idx) => {
        if (block.type === 'heading') {
          return (
            <div key={idx} className="flex items-center gap-2 pt-0.5">
              <span
                className={`h-3.5 w-1 shrink-0 rounded-full ${
                  isEmergency
                    ? 'bg-rose-600 dark:bg-rose-400'
                    : isObsidian
                      ? 'bg-[#0F766E] dark:bg-teal-400'
                      : 'bg-[#0F766E]'
                }`}
                aria-hidden="true"
              />
              <h4
                className={`font-extrabold tracking-tight ${
                  compact ? 'text-[12px]' : 'text-[13.5px]'
                } ${
                  isObsidian
                    ? isEmergency
                      ? 'text-rose-800 dark:text-rose-200'
                      : 'text-[#0F2438] dark:text-white'
                    : 'text-slate-900'
                }`}
              >
                {renderFormattedInline(block.text, variant)}
              </h4>
            </div>
          );
        }

        if (block.type === 'paragraph') {
          return (
            <p
              key={idx}
              className={`leading-relaxed break-words ${
                compact ? 'text-[12px]' : 'text-[13.5px]'
              } ${isObsidian ? 'text-[#334E68] dark:text-slate-200' : 'text-slate-700'}`}
            >
              {renderFormattedInline(block.text, variant)}
            </p>
          );
        }

        if (block.type === 'ordered') {
          return (
            <ol key={idx} className="space-y-2">
              {block.items.map((item, sIdx) => (
                <li
                  key={sIdx}
                  className={`flex items-start gap-2.5 rounded-2xl border px-3 py-2 ${
                    isObsidian
                      ? 'border-[#D8E2E9] bg-[#F4F7F9] dark:border-slate-800/90 dark:bg-[#0D1722]'
                      : 'border-slate-200 bg-slate-50'
                  }`}
                >
                  <span
                    className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-lg text-[10px] font-extrabold ${
                      isObsidian
                        ? 'border border-[#0F766E]/30 bg-[#0F766E]/10 text-[#0F766E] dark:border-teal-400/35 dark:bg-teal-500/15 dark:text-teal-200'
                        : 'bg-[#0F766E] text-white'
                    }`}
                  >
                    {item.num}
                  </span>
                  <span
                    className={`min-w-0 flex-1 leading-relaxed break-words ${
                      compact ? 'text-[11.5px]' : 'text-[13px]'
                    } ${isObsidian ? 'text-[#334E68] dark:text-slate-200' : 'text-slate-700'}`}
                  >
                    {renderFormattedInline(item.text, variant)}
                  </span>
                </li>
              ))}
            </ol>
          );
        }

        if (block.type === 'bullets') {
          return (
            <ul
              key={idx}
              className={`space-y-2 rounded-2xl border p-3 ${
                isObsidian
                  ? 'border-[#D8E2E9] bg-[#F4F7F9] dark:border-slate-800/90 dark:bg-[#0C1520]'
                  : 'border-slate-200 bg-slate-50/90'
              }`}
            >
              {block.items.map((rawItem, bIdx) => {
                const kv = splitKeyValueItem(rawItem);
                const isCritical = kv?.key.toUpperCase() === 'CRITICAL';
                return (
                  <li key={bIdx} className="flex items-start gap-2">
                    <span
                      className={`mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full ${
                        isCritical
                          ? 'bg-rose-600 dark:bg-rose-400'
                          : isObsidian
                            ? 'bg-[#0F766E] dark:bg-teal-400'
                            : 'bg-[#0F766E]'
                      }`}
                    />
                    <div
                      className={`min-w-0 flex-1 leading-relaxed break-words ${
                        compact ? 'text-[11.5px]' : 'text-[12.5px]'
                      }`}
                    >
                      {kv ? (
                        <>
                          <span
                            className={`mr-1.5 font-extrabold ${
                              isCritical
                                ? 'text-rose-700 dark:text-rose-300'
                                : isObsidian
                                  ? 'text-[#0F766E] dark:text-teal-200'
                                  : 'text-slate-900'
                            }`}
                          >
                            {kv.key}:
                          </span>
                          <span className={isObsidian ? 'text-[#334E68] dark:text-slate-300' : 'text-slate-700'}>
                            {renderFormattedInline(kv.value, variant)}
                          </span>
                        </>
                      ) : (
                        <span className={isObsidian ? 'text-[#334E68] dark:text-slate-200' : 'text-slate-700'}>
                          {renderFormattedInline(rawItem, variant)}
                        </span>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          );
        }

        // Callout (`Disclaimer`, `Note`, `CRITICAL`)
        const isRose = block.tone === 'rose';
        return (
          <div
            key={idx}
            className={`flex items-start gap-2 rounded-2xl border px-3.5 py-2.5 text-[11px] leading-relaxed ${
              isRose
                ? isObsidian
                  ? 'border-rose-200 bg-rose-50 text-rose-900 dark:border-rose-500/35 dark:bg-rose-950/35 dark:text-rose-200'
                  : 'border-rose-200 bg-rose-50 text-rose-800'
                : isObsidian
                  ? 'border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-400/25 dark:bg-amber-500/10 dark:text-amber-100/90'
                  : 'border-amber-200 bg-amber-50 text-amber-900'
            }`}
          >
            {isRose ? (
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-600 dark:text-rose-400" />
            ) : (
              <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-400" />
            )}
            <div>
              <span className="mr-1 font-extrabold">{block.label}:</span>
              <span>{renderFormattedInline(block.text, variant)}</span>
            </div>
          </div>
        );
      })}

      {/* Structured Next Steps / Key Takeaways Card */}
      {cleanedBullets.length > 0 && (
        <div
          className={`overflow-hidden rounded-2xl border ${
            isEmergency
              ? isObsidian
                ? 'border-rose-200 bg-rose-50/90 dark:border-rose-500/35 dark:bg-rose-950/45'
                : 'border-rose-200 bg-rose-50/70'
              : isObsidian
                ? 'border-[#D8E2E9] bg-[#F4F7F9] dark:border-slate-700/70 dark:bg-[#0D1621]'
                : 'border-slate-200 bg-slate-50'
          }`}
        >
          <div
            className={`flex items-center gap-2 border-b px-3.5 py-2 text-[10.5px] font-extrabold tracking-wider uppercase ${
              isEmergency
                ? isObsidian
                  ? 'border-rose-200 bg-rose-100/70 text-rose-800 dark:border-rose-500/25 dark:bg-rose-500/10 dark:text-rose-300'
                  : 'border-rose-200 bg-rose-100/70 text-rose-700'
                : isObsidian
                  ? 'border-[#D8E2E9] bg-white text-[#0F766E] dark:border-slate-800 dark:bg-[#13202F] dark:text-teal-300'
                  : 'border-slate-200 bg-white text-[#0F766E]'
            }`}
          >
            {isEmergency ? (
              <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
            ) : (
              <Sparkles className="h-3.5 w-3.5 shrink-0" />
            )}
            <span>{resolvedTitle}</span>
          </div>
          <ul className={compact ? 'space-y-1.5 p-3' : 'space-y-2 p-3.5'}>
            {cleanedBullets.map((item, bIdx) => {
              const kv = splitKeyValueItem(item);
              const isCritical = kv?.key.toUpperCase() === 'CRITICAL';
              return (
                <li key={bIdx} className="flex items-start gap-2">
                  <CheckCircle2
                    className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${
                      isCritical || isEmergency
                        ? 'text-rose-600 dark:text-rose-400'
                        : isObsidian
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-emerald-600'
                    }`}
                  />
                  <div
                    className={`min-w-0 flex-1 leading-relaxed break-words ${
                      compact ? 'text-[11.5px]' : 'text-[12.5px]'
                    }`}
                  >
                    {kv ? (
                      <>
                        <span
                          className={`mr-1.5 font-extrabold ${
                            isCritical
                              ? 'text-rose-700 dark:text-rose-300'
                              : isObsidian
                                ? 'text-[#0F766E] dark:text-teal-200'
                                : 'text-slate-900'
                          }`}
                        >
                          {kv.key}:
                        </span>
                        <span className={isObsidian ? 'text-[#334E68] dark:text-slate-300' : 'text-slate-700'}>
                          {renderFormattedInline(kv.value, variant)}
                        </span>
                      </>
                    ) : (
                      <span
                        className={
                          isEmergency
                            ? isObsidian
                              ? 'text-rose-900 dark:text-rose-100'
                              : 'text-rose-900'
                            : isObsidian
                              ? 'text-[#334E68] dark:text-slate-300'
                              : 'text-slate-700'
                        }
                      >
                        {renderFormattedInline(item, variant)}
                      </span>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
};
