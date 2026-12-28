import { Image } from "expo-image";
import { useState } from "react";
import {
  FlatList,
  View,
  useWindowDimensions,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from "react-native";

import { cn } from "@/lib/utils";

type ProductGalleryProps = {
  images: string[];
  title: string;
};

// Swipeable gallery: one full-width square image per "page", dots below.
// Web uses clickable thumbnails; on a phone, swiping is the natural gesture.
// Which image is shown is UI state (useState), not server state.
export function ProductGallery({ images, title }: ProductGalleryProps) {
  // Screen width in dp, updates on rotation (web: window.innerWidth + resize).
  const { width } = useWindowDimensions();
  const [index, setIndex] = useState(0);

  if (images.length === 0) {
    return <View className="aspect-square w-full bg-muted" />;
  }

  // Called once the swipe has settled on a page.
  function handleMomentumScrollEnd(
    event: NativeSyntheticEvent<NativeScrollEvent>,
  ) {
    setIndex(Math.round(event.nativeEvent.contentOffset.x / width));
  }

  return (
    <View>
      <FlatList
        data={images}
        keyExtractor={(image) => image}
        horizontal
        pagingEnabled // snap to exactly one image per swipe
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={handleMomentumScrollEnd}
        // Every item is exactly `width` wide, so FlatList doesn't need to
        // measure them (it can compute any item's position instantly).
        getItemLayout={(_, i) => ({
          length: width,
          offset: width * i,
          index: i,
        })}
        renderItem={({ item, index: i }) => (
          <Image
            source={item}
            alt={`${title}, image ${i + 1} of ${images.length}`}
            contentFit="contain"
            transition={150}
            style={{ width, height: width }}
          />
        )}
      />

      {images.length > 1 && (
        <View className="flex-row justify-center gap-1.5 py-3">
          {images.map((image, i) => (
            <View
              key={image}
              className={cn(
                "size-2 rounded-full",
                i === index ? "bg-primary" : "bg-muted-foreground opacity-40",
              )}
            />
          ))}
        </View>
      )}
    </View>
  );
}
