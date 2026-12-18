export class MotionDebugger {
  constructor() {
    this.session = null
  }

  start() {
    this.session = {
      app: 'walters-golf',
      startedAt: new Date().toISOString(),
      labels: [],
      samples: [],
      events: [],
    }
  }

  label(name, note = '') {
    if (!this.session) return
    this.session.labels.push({ at: performance.now(), name, note })
  }

  sample(data) {
    if (this.session) this.session.samples.push(data)
  }

  event(data) {
    if (this.session) this.session.events.push(data)
  }

  stop() {
    const result = this.session
    this.session = null
    return result
  }

  get active() {
    return !!this.session
  }

  get count() {
    return this.session?.samples.length || 0
  }
}
