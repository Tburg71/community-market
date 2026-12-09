export class SkillWantedServiceError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly details?: Record<string, string>,
  ) {
    super(message);
    this.name = "SkillWantedServiceError";
  }
}