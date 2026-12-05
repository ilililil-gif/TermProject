/**
 * Scroll reveal: elements with the "reveal" class fade in the first time they scroll into view.
 * Pass revealRef as a ref callback. Without IntersectionObserver (old browsers, tests) the element is shown at once.
 */
let observer: IntersectionObserver | null = null

function getObserver(): IntersectionObserver | null {
  if (typeof IntersectionObserver === 'undefined') return null
  observer ??= new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          entry.target.classList.add('in')
          observer?.unobserve(entry.target)
        }
      }
    },
    { threshold: 0.12, rootMargin: '0px 0px -40px 0px' },
  )
  return observer
}

export function revealRef(el: HTMLElement | null): (() => void) | undefined {
  if (!el) return undefined
  const io = getObserver()
  if (io) io.observe(el)
  else el.classList.add('in')
  return () => io?.unobserve(el)
}
