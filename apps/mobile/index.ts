import { registerRootComponent } from "expo";

import { HelloScreen } from "@/hello-screen";

// Tells React Native which component is the root of the app
// (works the same in Expo Go and in a native build).
registerRootComponent(HelloScreen);
