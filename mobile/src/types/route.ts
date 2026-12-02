/** GET /api/v1/routes — 건물까지의 보행 경로 */
export interface WalkingRoute {
  destination: {id: number; name: string};
  distanceMeters: number;
  durationSeconds: number;
  includesSteps: boolean;
  startAccessMeters: number;
  endAccessMeters: number;
  points: {latitude: number; longitude: number}[];
  attribution: string;
}
