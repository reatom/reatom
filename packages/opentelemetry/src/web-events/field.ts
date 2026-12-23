export type Field = HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement
export const sensitive = (field: Field) =>
  /^(password|hidden|file|email|tel)$/i.test(field.type) ||
  /email|phone|\btel\b|password|passcode|secret|token|cc-|one-time-code|credit.?card|card.?number|cvc|cvv|\bpin\b|\botp\b/i.test(
    [
      field.autocomplete,
      field.name,
      field.id,
      field.getAttribute('data-analytics-field'),
    ].join(' '),
  )

export const privateTarget = (node: EventTarget | null) => {
  const element = node as Element | null
  return (
    element?.closest?.('[data-analytics-ignore]') ||
    (element?.matches?.('input,textarea,select') && sensitive(element as Field))
  )
}
