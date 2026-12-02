/** The property `property` for the other side: each `left` part of its name becomes `right`, and each `right` part `left`. */
export function flipEdge(property: string): string {
  return property
    .split('-')
    .map((part) => {
      if (part === 'left') return 'right'
      return part === 'right' ? 'left' : part
    })
    .join('-')
}
