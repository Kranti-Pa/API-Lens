import { redactFormText, redactHeaders, redactJsonText, redactUrl } from '@/services/requestCapture/redact';
import type { BodyPreview, CapturedRequest } from '@/types/capture';

function hardenBody(body: BodyPreview): BodyPreview {
  if (body.kind === 'json') return { ...body, text: redactJsonText(body.text) };
  if (body.kind === 'text') return { ...body, text: redactFormText(body.text) };
  return body;
}

export function hardenRequest(request: CapturedRequest): CapturedRequest {
  const safeUrl = redactUrl(request.url);
  const requestHeaders = redactHeaders(request.requestHeaders);
  const responseHeaders = redactHeaders(request.responseHeaders);
  const redactedHeaderNames = Array.from(
    new Set([
      ...request.redactedHeaderNames,
      ...requestHeaders.redactedHeaderNames,
      ...responseHeaders.redactedHeaderNames,
      ...(safeUrl.redacted ? ['url-credentials'] : []),
    ]),
  );
  return {
    ...request,
    url: safeUrl.url,
    requestHeaders: requestHeaders.headers,
    responseHeaders: responseHeaders.headers,
    redactedHeaderNames,
    requestBody: hardenBody(request.requestBody),
    responseBody: hardenBody(request.responseBody),
  };
}
