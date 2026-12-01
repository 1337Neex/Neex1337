export const orbitStart = 4;
export const faceChapter = 5;
export const priceChapter = 7;
export const signoffChapter = 8;
const signoffPose = { yaw: 6 * Math.PI, pitch: 0, roll: 0, zoom: .88, x: 0, y: 0, explode: 0, clasp: 0, dark: 0, reading: 0 };

const poses = [
  { yaw: -.56, pitch: 0, roll: -.085, zoom: .97, x: .154, y: .025, explode: 0, clasp: 0, dark: 0, reading: 0 },
  { yaw: -1.26, pitch: .10, roll: -.27, zoom: .94, x: .060, y: .012, explode: 0, clasp: 0, dark: .22, reading: 0 },
  { yaw: -1.12, pitch: .08, roll: -.17, zoom: .82, x: .035, y: .018, explode: 1, clasp: .18, dark: 1, reading: 0 },
  { yaw: -2.23, pitch: -.14, roll: -.22, zoom: 1.15, x: .14, y: .02, explode: .02, clasp: 1, dark: .93, reading: 0 },
  { yaw: 0, pitch: 0, roll: 0, zoom: .88, x: .154, y: .025, explode: 0, clasp: 0, dark: 0, reading: 0 },
  { yaw: 2 * Math.PI, pitch: 0, roll: 0, zoom: .88, x: .154, y: .025, explode: 0, clasp: 0, dark: 0, reading: 1 },
  { yaw: 4 * Math.PI, pitch: 0, roll: 0, zoom: .88, x: -.154, y: .025, explode: 0, clasp: 0, dark: 0, reading: 1 },
  { yaw: 6 * Math.PI, pitch: 0, roll: 0, zoom: .88, x: .154, y: .025, explode: 0, clasp: 0, dark: 0, reading: 0 },
  signoffPose,
  signoffPose
];

export function watchPose(progress, narrow = false) {
  const position = Math.max(0, Math.min(poses.length - 1, progress));
  const index = Math.min(Math.floor(position), poses.length - 2);
  let fraction = position - index;
  if (index >= faceChapter && index < signoffChapter) {
    const start = narrow && index < priceChapter ? .62 : .28;
    fraction = Math.max(0, Math.min(1, (fraction - start) / (.94 - start)));
  }
  const eased = fraction * fraction * (3 - 2 * fraction);
  const pose = Object.fromEntries(Object.keys(poses[index]).map(key => [
    key, poses[index][key] + (poses[index + 1][key] - poses[index][key]) * eased
  ]));
  pose.center = index >= orbitStart ? 1 : index === orbitStart - 1 ? eased : 0;
  pose.signoff = index >= signoffChapter ? 1 : index === priceChapter ? eased : 0;
  pose.reveal = index === signoffChapter ? eased : 0;
  if (pose.reveal > 0) pose.dark = pose.reveal;
  return pose;
}
