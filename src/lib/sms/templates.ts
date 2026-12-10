import { resolveAppBaseUrl } from "@/lib/sms/app-base-url";
import { renderSmsTemplate } from "@/lib/sms/templates/render-core";

export * from "@/lib/sms/templates/keys";
export * from "@/lib/sms/templates/render-core";
export * from "@/lib/sms/templates/section82";

const KEYWORD_DIGEST_TEMPLATE =
  "{{count}} new items match your keywords: {{shortList}}. {{link}}";

export function renderKeywordDigestBody(input: {
  count: number;
  summaries: string[];
  link?: string;
}): string {
  const shortList = input.summaries.slice(0, 3).join("; ");
  const link = input.link ?? `${resolveAppBaseUrl()}/settings/keywords`;
  return renderSmsTemplate(KEYWORD_DIGEST_TEMPLATE, {
    count: input.count,
    shortList,
    link,
  });
}

export function renderMarketingDigestBody(input: {
  count: number;
  summaries: string[];
  link?: string;
}): string {
  const shortList = input.summaries.slice(0, 3).join("; ");
  const link = input.link ?? resolveAppBaseUrl();
  return `${input.count} new updates for you: ${shortList}. ${link}`;
}