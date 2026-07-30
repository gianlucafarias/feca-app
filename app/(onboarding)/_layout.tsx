import { Stack } from "expo-router";

export default function OnboardingLayout() {
  return (
    <Stack
      screenOptions={{
        fullScreenGestureEnabled: false,
        gestureEnabled: false,
        headerShown: false,
      }}
    />
  );
}
