import { View } from "react-native";

export interface CafeSceneProps {
  /** Rain on the window. */
  rain: boolean;
  /** A fire in the room. */
  fire: boolean;
  /** Holds every movement still. */
  paused: boolean;
  /** How much of the bottom of the screen the strip covers, in pixels. */
  floor: number;
}

/** The drawn room is for the web app, which is also what the Device runs. */
export function CafeScene(_props: CafeSceneProps) {
  return <View style={{ flex: 1, backgroundColor: "#1b1630" }} />;
}
