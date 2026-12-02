/**
 * 仅在横向 Tab 容器实际发生溢出时，平滑滚动容器自身以居中目标按钮。
 * 避免使用 Element.scrollIntoView() 触发祖先容器滚动或非溢出状态下的多余重绘闪烁。
 */
export function scrollTabIntoCenter(button: HTMLElement): void {
  const container = button.parentElement
  if (!container || container.scrollWidth <= container.clientWidth + 1) {
    return
  }

  const targetLeft = button.offsetLeft - (container.clientWidth - button.clientWidth) / 2
  const maxScrollLeft = container.scrollWidth - container.clientWidth
  const clampedLeft = Math.max(0, Math.min(maxScrollLeft, targetLeft))

  if (Math.abs(container.scrollLeft - clampedLeft) < 2) {
    return
  }

  container.scrollTo({ left: clampedLeft, behavior: 'smooth' })
}
