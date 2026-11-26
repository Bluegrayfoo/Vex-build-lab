// Remove only the step container. Keep every part ID and connection intact.
export function removeBuildStep(state, stepId) {
  const index = state.steps.findIndex(step => step.id === stepId)
  if (index <= 0) return null
  const previousId = state.steps[index - 1].id
  const moveWork = items => items.map(item => item.stepId === stepId ? { ...item, stepId: previousId } : item)
  return {
    ...state,
    steps: state.steps.filter(step => step.id !== stepId),
    placed: moveWork(state.placed),
    attachments: moveWork(state.attachments ?? []),
    activeStep: state.activeStep >= index ? state.activeStep - 1 : state.activeStep,
  }
}
