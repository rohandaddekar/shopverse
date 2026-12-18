import { colors } from "@shopverse/design-tokens";
import type { Product } from "@shopverse/shared-types";
import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  RefreshControl,
  View,
  type ListRenderItem,
} from "react-native";

import { Button } from "@/components/ui/button";
import { Text } from "@/components/ui/text";
import { useColorScheme } from "@/hooks/use-color-scheme";

import {
  keepOnlyFirstProductsPage,
  useInfiniteProducts,
} from "../api/get-products";
import { ProductCard } from "./product-card";

// Module level = the same function every render, so FlatList doesn't
// think its props changed. w-1/2 + p-1.5 = 2 columns with a gap; an odd
// last card stays half width (flex-1 would stretch it to full width).
const renderItem: ListRenderItem<Product> = ({ item }) => (
  <View className="w-1/2 p-1.5">
    <ProductCard product={item} />
  </View>
);

const keyExtractor = (item: Product) => item.id;

function ErrorState({
  message,
  onRetry,
}: {
  message: string;
  onRetry: () => void;
}) {
  return (
    <View className="items-center gap-3 p-6">
      <Text className="text-center text-destructive">{message}</Text>
      <Button variant="outline" onPress={onRetry}>
        <Text>Retry</Text>
      </Button>
    </View>
  );
}

export function ProductList() {
  const scheme = useColorScheme();
  const queryClient = useQueryClient();
  const query = useInfiniteProducts();
  // Our own flag, NOT query.isRefetching: that one is also true for
  // background refetches (app back in the foreground), and the pull-down
  // spinner should only show when the user actually pulled.
  const [isPullRefreshing, setIsPullRefreshing] = useState(false);

  // Props, not classes → colors from the tokens (see CLAUDE.md, design tokens).
  const primary = colors[scheme].primary;

  // First load: nothing to show yet.
  if (query.isPending) {
    return (
      <View className="flex-1 items-center justify-center">
        <ActivityIndicator size="large" color={primary} />
      </View>
    );
  }

  // The FIRST page failed (isLoadingError). Not plain isError: that is also
  // true when page 7 fails, and then we keep the 6 pages we already have.
  if (query.isLoadingError) {
    return (
      <View className="flex-1 justify-center">
        <ErrorState
          message={query.error.message}
          onRetry={() => void query.refetch()}
        />
      </View>
    );
  }

  const { products, total } = query.data;
  const { hasNextPage, isFetchingNextPage, isFetchNextPageError } = query;

  function handleEndReached() {
    // onEndReached can fire several times in a row, and fetchNextPage()
    // would start (and cancel) a request each time → guard it. After a
    // failed page we wait for the Retry button instead of looping.
    if (hasNextPage && !isFetchingNextPage && !isFetchNextPageError) {
      void query.fetchNextPage();
    }
  }

  async function handleRefresh() {
    setIsPullRefreshing(true);
    keepOnlyFirstProductsPage(queryClient);
    try {
      await query.refetch();
    } finally {
      setIsPullRefreshing(false);
    }
  }

  function renderFooter() {
    if (isFetchingNextPage) {
      return <ActivityIndicator className="py-6" color={primary} />;
    }
    if (isFetchNextPageError) {
      return (
        <ErrorState
          message={query.error?.message ?? "Could not load more products"}
          onRetry={() => void query.fetchNextPage()}
        />
      );
    }
    if (!hasNextPage && products.length > 0) {
      return (
        <Text variant="muted" className="py-6 text-center">
          You&apos;ve seen all {total} products
        </Text>
      );
    }
    return undefined; // FlatList's footer prop doesn't accept null
  }

  return (
    // FlatList = a virtualized list: only the rows near the screen are
    // rendered (web: a plain .map() renders all of them). That's what keeps
    // scrolling smooth with thousands of items.
    <FlatList
      data={products}
      renderItem={renderItem}
      keyExtractor={keyExtractor}
      numColumns={2}
      contentContainerClassName="p-1.5"
      // Load the next page when the user is half a screen from the end.
      onEndReached={handleEndReached}
      onEndReachedThreshold={0.5}
      ListFooterComponent={renderFooter()}
      ListEmptyComponent={
        <Text variant="muted" className="p-6 text-center">
          No products yet
        </Text>
      }
      // Pull-to-refresh. colors = Android spinner, tintColor = iOS spinner.
      refreshControl={
        <RefreshControl
          refreshing={isPullRefreshing}
          onRefresh={() => void handleRefresh()}
          colors={[primary]}
          tintColor={primary}
          progressBackgroundColor={colors[scheme].card}
        />
      }
    />
  );
}
