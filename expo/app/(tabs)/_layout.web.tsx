import { Tabs } from "expo-router/js-tabs";
import { SymbolView } from "expo-symbols";

import { Gate } from "@/components/bunker/Gate";
import { FloatingTabBar } from "@/components/floating-tab-bar";
import { accent, tabs } from "@/lib/tabs";

export default function TabsLayout() {
  return (
    <Gate>
      <Tabs screenOptions={{ headerShown: false, tabBarActiveTintColor: accent }} tabBar={(props) => <FloatingTabBar {...props} />}>
        {tabs.map((tab) => (
          <Tabs.Screen
            key={tab.name}
            name={tab.name}
            options={{
              title: tab.title,
              tabBarIcon: ({ color, size }) => <SymbolView name={{ web: tab.web }} tintColor={color} size={size} />,
            }}
          />
        ))}
      </Tabs>
    </Gate>
  );
}
