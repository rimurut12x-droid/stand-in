import { Composition } from "remotion";
import { StandIn, DURATION, FPS } from "./StandIn";

export const RemotionRoot: React.FC = () => {
  return <Composition id="StandIn" component={StandIn} durationInFrames={DURATION} fps={FPS} width={1920} height={1080} />;
};
