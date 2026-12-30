import { useState } from "react";
import { Text, View } from "react-native";

import { useSession } from "@/lib/session";
import { countUnsent } from "@/lib/storage";

import { TextButton, mutedText } from "./SleepParts";

/** How long a change already on its way gets to arrive before asking. */
const WAIT_MS = 3000;

/** Signs out, and asks first when that would lose changes not sent yet. */
export function SignOutButton() {
  const { session, signOut } = useSession();
  const [busy, setBusy] = useState(false);
  const [unsent, setUnsent] = useState(0);
  const userId = session?.user.id;

  const leave = async () => {
    setBusy(true);
    await signOut();
  };
  const ask = async () => {
    if (!userId) return;
    setBusy(true);
    const until = Date.now() + WAIT_MS;
    let left = await countUnsent(userId);
    while (left > 0 && Date.now() < until) {
      await new Promise((resolve) => setTimeout(resolve, 250));
      left = await countUnsent(userId);
    }
    if (left === 0) return leave();
    setUnsent(left);
    setBusy(false);
  };

  if (unsent === 0) {
    return (
      <TextButton
        title={busy ? "Signing out" : "Sign out"}
        disabled={busy}
        onPress={() => void ask()}
      />
    );
  }
  return (
    <View style={{ gap: 12 }}>
      <Text accessibilityRole="alert" style={mutedText}>
        {unsent === 1 ? "1 change has" : `${unsent} changes have`} not been sent
        yet. Signing out now loses {unsent === 1 ? "it" : "them"}. To keep{" "}
        {unsent === 1 ? "it" : "them"}, stay signed in until there is a
        connection.
      </Text>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
        <TextButton
          title="Stay signed in"
          filled
          disabled={busy}
          onPress={() => setUnsent(0)}
        />
        <TextButton
          title="Sign out anyway"
          disabled={busy}
          onPress={() => void leave()}
        />
      </View>
    </View>
  );
}
