/**
 * Sample React Native App
 * https://github.com/facebook/react-native
 *
 * @format
 */

import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AppState,
  AccessibilityInfo,
  ActivityIndicator,
  Alert,
  Animated,
  DeviceEventEmitter,
  Easing,
  FlatList,
  Image,
  Modal,
  NativeModules,
  PermissionsAndroid,
  PanResponder,
  Platform,
  Pressable,
  requireNativeComponent,
  ScrollView,
  Share,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  ToastAndroid,
  View,
} from 'react-native';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { NavigationContainer, useNavigation } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createDrawerNavigator } from '@react-navigation/drawer';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import MaterialIcons from 'react-native-vector-icons/MaterialIcons';
import { WebView } from 'react-native-webview';
import Clipboard from '@react-native-clipboard/clipboard';
import * as Keychain from 'react-native-keychain';
import { launchImageLibrary } from 'react-native-image-picker';
import {
  API_BASE_URL,
  authApi,
  contentApi,
  shopApi,
  orderApi,
  storeApi,
  productSubscriptionApi,
  subscriptionApi,
  setUnauthorizedHandler,
  userApi,
} from './src/api/client';
import {
  payForOrder,
  payForProductSubscription,
  payForSubscription,
} from './src/services/paymentService';
import {
  BannerAd,
  BannerAdSize,
  testBannerId,
  initializeAds,
  showInterstitial,
} from './src/services/adsService';

const colors = {
  bg: '#09090B',
  card: '#18181B',
  raised: '#52525B',
  gold: '#F59E0B',
  live: '#ef4444',
  text: '#F9FAFB',
  muted: '#A1A1AA',
  border: '#3F3F46',
  success: '#22C55E',
};
const Stack = createNativeStackNavigator();
const ProfileDrawer = createDrawerNavigator();
const toast = (message: string) =>
  ToastAndroid.show(message, ToastAndroid.SHORT);
const linking = {
  prefixes: ['https://devdarshanlive.com', 'https://www.devdarshanlive.com', 'devdarshanlive://'],
  config: {
    screens: {
      Main: '',
      Video: 'video/:id',
      Product: 'products/:id',
      Order: 'orders/:id',
      Checkout: 'checkout',
      Notifications: 'notifications',
      Subscription: 'subscription',
      Contact: 'contact',
      Privacy: 'privacy-policy',
      Terms: 'terms-conditions',
      Shipping: 'shipping-policy',
      Refund: 'refund-policy',
    },
  },
};
const PullRefreshScrollView = ({
  onRefresh,
  children,
  pullStartMinY = 52,
  pullIndicatorTop = 60,
  ...props
}: any) => {
  const refreshingRef = useRef(false);
  const scrollY = useRef(0);
  const containerTop = useRef(0);
  const containerRef = useRef<React.ElementRef<typeof View>>(null);
  const gestureStartedAtTop = useRef(false);
  const pull = useRef(new Animated.Value(0)).current;
  const refresh = async () => {
    if (refreshingRef.current) return;
    refreshingRef.current = true;
    Animated.spring(pull, { toValue: 48, useNativeDriver: true }).start();
    try {
      await Promise.all([
        onRefresh(),
        new Promise<void>(resolve => setTimeout(resolve, 1200)),
      ]);
    } finally {
      refreshingRef.current = false;
      Animated.spring(pull, { toValue: 0, useNativeDriver: true }).start();
    }
  };
  const responder = useRef(PanResponder.create({
    onMoveShouldSetPanResponderCapture: (_, gesture) => {
      const isPull = gestureStartedAtTop.current &&
        scrollY.current <= 1 &&
        gesture.dy > 2 &&
        gesture.dy > Math.abs(gesture.dx);
      if (isPull) refresh();
      return isPull;
    },
    onPanResponderRelease: () => {
      gestureStartedAtTop.current = false;
      if (!refreshingRef.current)
        Animated.spring(pull, { toValue: 0, useNativeDriver: true }).start();
    },
    onPanResponderTerminate: () => {
      gestureStartedAtTop.current = false;
      if (!refreshingRef.current)
        Animated.spring(pull, { toValue: 0, useNativeDriver: true }).start();
    },
  })).current;
  return (
    <View
      ref={containerRef}
      style={styles.pullRefreshContainer}
      onLayout={() => {
        containerRef.current?.measureInWindow((_x: number, y: number) => {
          containerTop.current = y;
        });
      }}
      onTouchStartCapture={event => {
        gestureStartedAtTop.current =
          scrollY.current <= 1 &&
          event.nativeEvent.pageY >= containerTop.current + pullStartMinY;
      }}
      {...responder.panHandlers}
    >
      <Animated.ScrollView
        {...props}
        onScroll={event => {
          const nextOffset = Math.max(0, event.nativeEvent.contentOffset.y);
          scrollY.current = nextOffset;
          props.onScroll?.(event);
        }}
        scrollEventThrottle={16}
        style={props.style}
      >
        {children}
      </Animated.ScrollView>
      <Animated.View
        pointerEvents="none"
        style={[
          styles.pullRefreshIndicator,
          {
            top: pullIndicatorTop,
            opacity: pull.interpolate({
              inputRange: [0, 10, 28],
              outputRange: [0, 0, 1],
              extrapolate: 'clamp',
            }),
            transform: [{ translateY: Animated.subtract(pull, 48) }],
          },
        ]}
      >
        <View style={styles.pullRefreshBubble}>
          <ActivityIndicator color={colors.gold} />
        </View>
      </Animated.View>
    </View>
  );
};
const Button = ({
  title,
  onPress,
  secondary = false,
  loading = false,
  disabled = false,
}: any) => (
  <Pressable
    accessibilityRole="button"
    accessibilityState={{ disabled: disabled || loading, busy: loading }}
    disabled={disabled || loading}
    onPress={onPress}
    style={[
      styles.button,
      secondary && styles.secondary,
      (disabled || loading) && styles.disabledButton,
    ]}
  >
    {loading && <ActivityIndicator size="small" color="#18181B" style={styles.buttonSpinner} />}
    <Text style={styles.buttonText}>{loading ? 'Please wait...' : title}</Text>
  </Pressable>
);
const PasswordField = ({
  placeholder,
  value,
  onChangeText,
  visible,
  onToggle,
  autoComplete,
  textContentType,
}: any) => (
  <View style={styles.passwordField}>
    <TextInput
      placeholder={placeholder}
      placeholderTextColor={colors.muted}
      value={value}
      onChangeText={onChangeText}
      style={styles.passwordInput}
      secureTextEntry={!visible}
      autoComplete={autoComplete}
      textContentType={textContentType}
      importantForAutofill="yes"
    />
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={visible ? `Hide ${placeholder}` : `Show ${placeholder}`}
      onPress={onToggle}
      style={styles.passwordToggle}
    >
      <MaterialIcons
        name={visible ? 'visibility-off' : 'visibility'}
        size={22}
        color={colors.muted}
      />
    </Pressable>
  </View>
);
const Header = ({ title: _title, onMenu, onLayout, safeTop = true }: any) => {
  const navigation = useNavigation<any>();
  const insets = useSafeAreaInsets();
  const [branding, setBranding] = useState<any>({});
  useEffect(() => {
    contentApi
      .settings()
      .then(response =>
        setBranding(response.data?.settings || response.data || {}),
      )
      .catch(() => { });
  }, []);
  const siteName = branding.site_name || 'Dev Darshan Live';
  return (
    <View
      style={[
        styles.headerRow,
        safeTop && { paddingTop: insets.top + 4 },
      ]}
      onLayout={onLayout}
    >
      <View style={styles.brand}>
        {branding.logo ? (
          <ServerImage image={branding.logo} title="Dev Darshan Live logo" style={styles.brandImage} />
        ) : (
          <Text style={styles.brandFallback}>ॐ</Text>
        )}
        <Text numberOfLines={1} style={styles.logoRow}>
          {siteName}
        </Text>
      </View>
      <View style={styles.headerActions}>
        {onMenu && (
          <Pressable
            onPress={onMenu}
            accessibilityLabel="Open profile menu"
            style={[styles.notificationButton, styles.firstHeaderAction]}
          >
            <MaterialIcons name="menu" size={24} color={colors.muted} />
          </Pressable>
        )}
        <Pressable
          onPress={() => navigation.navigate('Notifications')}
          accessibilityLabel="Notifications"
          style={styles.notificationButton}
        >
          <MaterialIcons
            name="notifications-none"
            size={22}
            color={colors.muted}
          />
        </Pressable>
      </View>
    </View>
  );
};
const mediaUrl = (value: any) => {
  if (!value) return undefined;
  if (/^https?:\/\//i.test(value)) return value;
  return `${API_BASE_URL.replace(/\/api\/?$/, '')}${value.startsWith('/') ? '' : '/'
    }${value}`;
};
const NativeGifImage = Platform.OS === 'android'
  ? requireNativeComponent<any>('ServerGifImage')
  : null;
const ServerImage = ({
  image,
  title,
  style,
  resizeMode = 'cover',
}: {
  image: any;
  title?: string;
  style: any;
  resizeMode?: 'cover' | 'contain' | 'stretch' | 'center';
}) => {
  const uri = mediaUrl(image);
  if (!uri) return null;
  if (!/^data:image\/gif/i.test(uri) && !/\.gif(?:[?#]|$)/i.test(uri)) {
    return <Image source={{ uri }} style={style} resizeMode={resizeMode} />;
  }
  if (NativeGifImage) {
    return (
      <View pointerEvents="none" style={[style, { overflow: 'hidden' }]}>
        <NativeGifImage
          uri={uri}
          resizeMode={resizeMode}
          style={StyleSheet.absoluteFill}
        />
      </View>
    );
  }
  const objectFit = resizeMode === 'stretch'
    ? 'fill'
    : resizeMode === 'center'
      ? 'contain'
      : resizeMode;
  const escapedUri = uri
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
  const escapedTitle = String(title || 'Animated banner')
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
  return (
    <WebView
      accessibilityLabel={title || 'Animated banner'}
      source={{
        html: `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no"><style>html,body,img{width:100%;height:100%;margin:0;padding:0;background:#111;overflow:hidden}img{display:block;object-fit:${objectFit}}</style></head><body><img src="${escapedUri}" alt="${escapedTitle}"></body></html>`,
        baseUrl: API_BASE_URL.replace(/\/api\/?$/, ''),
      }}
      pointerEvents="none"
      scrollEnabled={false}
      javaScriptEnabled={false}
      originWhitelist={['https://*', 'http://*', 'data:*']}
      overScrollMode="never"
      style={style}
    />
  );
};
const formatUserDate = (value: any, fallback = '') => {
  if (!value) return fallback;
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return fallback;
  return date.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
};
const AuthBrand = () => {
  const [branding, setBranding] = useState<any>({});
  useEffect(() => {
    contentApi
      .settings()
      .then(response =>
        setBranding(response.data?.settings || response.data || {}),
      )
      .catch(() => { });
  }, []);
  return (
    <View style={styles.authBrand}>
      {branding.logo ? (
        <ServerImage image={branding.logo} title="Dev Darshan Live logo" style={styles.authLogo} />
      ) : (
        <Text style={styles.authLogoFallback}>ॐ</Text>
      )}
      <Text numberOfLines={1} style={styles.authBrandText}>
        {branding.site_name || 'Dev Darshan Live'}
      </Text>
    </View>
  );
};
const validateDeliveryFields = (fields: any) => {
  const name = String(fields.full_name).trim();
  const phone = String(fields.phone).replace(/[\s-]/g, '');
  const address = String(fields.address).trim();
  const city = String(fields.city).trim();
  const state = String(fields.state).trim();
  const pincode = String(fields.postal_code).trim();
  const errors: Record<string, string> = {};
  if (name.length < 2 || name.length > 80 || !/\p{L}/u.test(name))
    errors.full_name = 'Enter a full name from 2 to 80 characters.';
  if (!/^(?:\+91)?[6-9]\d{9}$/.test(phone))
    errors.phone = 'Enter a valid 10-digit Indian mobile number.';
  if (address.length < 15 || address.length > 300 || !/\p{L}/u.test(address))
    errors.address = 'Enter a complete address from 15 to 300 characters.';
  if (city.length < 2 || city.length > 80 || !/\p{L}/u.test(city))
    errors.city = 'Enter a valid city from 2 to 80 characters.';
  if (state.length < 2 || state.length > 80 || !/\p{L}/u.test(state))
    errors.state = 'Enter a valid state from 2 to 80 characters.';
  if (!/^[1-9]\d{5}$/.test(pincode))
    errors.postal_code = 'Enter a valid 6-digit pincode.';
  return errors;
};
const apiErrorMessage = (error: any, fallback: string) => {
  const response = error?.response?.data;
  return response?.message || response?.errors?.[0]?.msg || fallback;
};
const orderAmount = (order: any) => Number(
  order?.paid_amount ??
  order?.total_amount ??
  order?.grand_total ??
  order?.total ??
  order?.amount ??
  order?.subtotal ??
  0,
);
const shouldShowFreeUserAds = async () => {
  try {
    const [profileResponse, settingsResponse] = await Promise.all([
      authApi.profile(),
      contentApi.settings(),
    ]);
    const user = profileResponse.data?.user;
    const settings = settingsResponse.data?.settings;
    const isPremium = Number(user?.plan_id || 1) > 1 &&
      !!user?.subscription_expiry &&
      new Date(user.subscription_expiry).getTime() > Date.now();
    return !isPremium && Number(settings?.free_user_ads_enabled) === 1;
  } catch {
    return false;
  }
};
const openVideoWithAd = async (navigation: any, id: any) => {
  if (!id) return;
  if (await shouldShowFreeUserAds()) await showInterstitial();
  navigation.navigate('Video', { id });
};
const AdBanner = () => {
  const [showAd, setShowAd] = useState(false);
  useEffect(() => {
    const refreshAdEligibility = () => Promise.all([authApi.profile(), contentApi.settings()]).then(([profileResponse, settingsResponse]) => {
      const user = profileResponse.data?.user;
      const settings = settingsResponse.data?.settings;
      const isPremium = Number(user?.plan_id || 1) > 1 &&
        !!user?.subscription_expiry &&
        new Date(user.subscription_expiry).getTime() > Date.now();
      setShowAd(!isPremium && Number(settings?.free_user_ads_enabled) === 1);
    }).catch(() => setShowAd(false));
    refreshAdEligibility();
    const subscription = AppState.addEventListener('change', state => {
      if (state === 'active') refreshAdEligibility();
    });
    return () => subscription.remove();
  }, []);
  if (!showAd) return null;
  return <View style={styles.adBanner}><BannerAd unitId={testBannerId} size={BannerAdSize.BANNER} /></View>;
};
const Home = ({ navigation }: any) => {
  const [feed, setFeed] = useState<any>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<number | null>(null);
  const [headerHeight, setHeaderHeight] = useState(0);
  const loadFeed = (showLoading = true) => {
    if (showLoading) setLoading(true);
    setError('');
    return contentApi
      .home()
      .then(r => setFeed(r.data || {}))
      .catch(() => {
        if (showLoading) setError('Unable to load the devotional feed.');
        else toast('Unable to refresh the devotional feed.');
      })
      .finally(() => {
        if (showLoading) setLoading(false);
      });
  };
  useEffect(() => {
    loadFeed();
  }, []);
  const banners = Array.isArray(feed.banners) ? feed.banners : [];
  const categories = Array.isArray(feed.categories) ? feed.categories : [];
  const liveStreams = Array.isArray(feed.liveStreams) ? feed.liveStreams : [];
  const filteredLiveStreams =
    selectedCategory === null
      ? liveStreams
      : liveStreams.filter(
        (item: any) => Number(item.category_id) === selectedCategory,
      );
  const featuredVideos = Array.isArray(feed.featuredVideos)
    ? feed.featuredVideos
    : [];
  const latestVideos = Array.isArray(feed.latestVideos)
    ? feed.latestVideos
    : [];
  const openVideo = (item: any) => openVideoWithAd(navigation, item.id);
  const openBanner = (banner: any) => {
    const match = String(banner.link || '').match(/video\/(\d+)/);
    if (match) openVideoWithAd(navigation, match[1]);
  };
  return (
    <PullRefreshScrollView
      onRefresh={() => loadFeed(false)}
      pullStartMinY={headerHeight}
      pullIndicatorTop={headerHeight + 8}
      stickyHeaderIndices={[0]}
      style={[styles.screen, styles.stickyScreen]}
      contentContainerStyle={styles.homeContent}
      showsVerticalScrollIndicator={false}
    >
      <Header
        onLayout={(event: any) =>
          setHeaderHeight(event.nativeEvent.layout.height)
        }
      />
      <AdBanner />
      {loading ? (
        <View style={styles.loading}>
          <ActivityIndicator color={colors.gold} />
          <Text style={styles.muted}>Loading live darshan...</Text>
        </View>
      ) : error ? (
        <View style={styles.emptyPanel}>
          <Text style={styles.empty}>{error}</Text>
          <Button title="Try again" onPress={loadFeed} />
        </View>
      ) : (
        <>
          {banners.length > 0 && (
            <ScrollView
              horizontal
              pagingEnabled
              showsHorizontalScrollIndicator={false}
              style={styles.bannerRail}
            >
              {banners.map((banner: any) => (
                <Pressable
                  key={String(banner.id)}
                  onPress={() => openBanner(banner)}
                  style={styles.bannerCard}
                >
                  <ServerImage image={banner.image} title={banner.title} style={styles.bannerImage} />
                  <View style={styles.bannerShade}>
                    <Text style={styles.bannerTitle}>{banner.title}</Text>
                    <Text style={styles.bannerAction}>Watch now</Text>
                  </View>
                </Pressable>
              ))}
            </ScrollView>
          )}
          {categories.length > 0 && (
            <>
              <Section title="Browse temples" />
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.chipRow}
              >
                <Pressable
                  onPress={() => setSelectedCategory(null)}
                  style={[
                    styles.categoryChip,
                    selectedCategory === null && styles.categoryChipActive,
                  ]}
                >
                  <MaterialIcons
                    name="apps"
                    size={18}
                    color={
                      selectedCategory === null ? colors.gold : colors.muted
                    }
                  />
                  <Text
                    numberOfLines={1}
                    style={[
                      styles.categoryText,
                      selectedCategory === null && styles.categoryTextActive,
                    ]}
                  >
                    All temples
                  </Text>
                </Pressable>
                {categories.map((category: any) => (
                  <Pressable
                    key={String(category.id)}
                    onPress={() => setSelectedCategory(Number(category.id))}
                    style={[
                      styles.categoryChip,
                      selectedCategory === Number(category.id) &&
                      styles.categoryChipActive,
                    ]}
                  >
                    {category.image ? (
                      <ServerImage image={category.image} title={category.name} style={styles.categoryImage} />
                    ) : (
                      <MaterialIcons
                        name="temple-hindu"
                        size={18}
                        color={colors.gold}
                      />
                    )}
                    <Text
                      numberOfLines={1}
                      style={[
                        styles.categoryText,
                        selectedCategory === Number(category.id) &&
                        styles.categoryTextActive,
                      ]}
                    >
                      {category.category_name}
                    </Text>
                  </Pressable>
                ))}
              </ScrollView>
            </>
          )}
          <Section
            title={
              selectedCategory === null
                ? 'Dev Darshan Live'
                : 'Filtered live darshan'
            }
          />
          {filteredLiveStreams.length > 0 ? (
            <View style={styles.liveGrid}>
              {filteredLiveStreams.map((item: any) => (
                <Pressable
                  key={String(item.id)}
                  onPress={() => openVideo(item)}
                  style={styles.liveCard}
                >
                  <ServerImage image={item.thumbnail || item.thumbnail_url} title={item.title} style={styles.liveImage} />
                  <View style={styles.liveBadge}>
                    <MaterialIcons name="radio" size={12} color={colors.text} />
                    <Text style={styles.liveBadgeText}>LIVE</Text>
                  </View>
                  <Text numberOfLines={2} style={styles.cardTitle}>
                    {item.title}
                  </Text>
                  <Text style={styles.viewCount}>
                    <MaterialIcons
                      name="visibility"
                      size={12}
                      color={colors.muted}
                    />{' '}
                    {item.total_views || 0} views
                  </Text>
                </Pressable>
              ))}
            </View>
          ) : (
            <View style={styles.emptyPanel}>
              <MaterialIcons name="search-off" size={28} color={colors.muted} />
              <Text style={styles.empty}>
                No live darshan found for this temple.
              </Text>
            </View>
          )}
          {featuredVideos.length > 0 && (
            <>
              <Section title="Featured videos" />
              <View style={styles.videoGrid}>
                {featuredVideos.map((item: any) => (
                  <Pressable
                    key={String(item.id)}
                    onPress={() => openVideo(item)}
                    style={styles.featuredCard}
                  >
                    <ServerImage image={item.thumbnail || item.thumbnail_url} title={item.title} style={styles.featuredImage} />
                    <Text numberOfLines={2} style={styles.cardTitle}>
                      {item.title}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </>
          )}
          <Section title="Latest devotional videos" />
          {latestVideos.length > 0 ? (
            <View style={styles.videoGrid}>
              {latestVideos.map((item: any) => (
                <Pressable
                  key={String(item.id)}
                  onPress={() => openVideo(item)}
                  style={styles.featuredCard}
                >
                  <ServerImage image={item.thumbnail || item.thumbnail_url} title={item.title} style={styles.featuredImage} />
                  <Text numberOfLines={2} style={styles.cardTitle}>
                    {item.title}
                  </Text>
                </Pressable>
              ))}
            </View>
          ) : (
            <View style={styles.emptyPanel}>
              <MaterialIcons
                name="ondemand-video"
                size={28}
                color={colors.muted}
              />
              <Text style={styles.empty}>No latest videos available yet.</Text>
            </View>
          )}
        </>
      )}
    </PullRefreshScrollView>
  );
};
const LiveScreen = ({ navigation }: any) => {
  const [streams, setStreams] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const loadStreams = (showLoading = true) => {
    if (showLoading) setLoading(true);
    setError('');
    return contentApi
      .videos({ type: 'live' })
      .then(r => {
        const videos = Array.isArray(r.data?.videos)
          ? r.data.videos
          : Array.isArray(r.data)
            ? r.data
            : [];
        setStreams(videos.filter((item: any) => Number(item.is_live) === 1));
      })
      .catch(() => {
        if (showLoading) setError('Unable to load live channels.');
        else toast('Unable to refresh live channels.');
      })
      .finally(() => {
        if (showLoading) setLoading(false);
      });
  };
  useEffect(() => {
    loadStreams();
  }, []);
  return (
    <PullRefreshScrollView
      onRefresh={() => loadStreams(false)}
      stickyHeaderIndices={[0]}
      style={[styles.screen, styles.stickyScreen]}
      contentContainerStyle={styles.homeContent}
      showsVerticalScrollIndicator={false}
    >
      <Header />
      <AdBanner />
      <View style={styles.liveHeading}>
        <View style={styles.liveDot} />
        <Text style={styles.liveHeadingText}>Dev Darshan Live Channels</Text>
      </View>
      {loading ? (
        <View style={styles.loading}>
          <ActivityIndicator color={colors.gold} />
          <Text style={styles.muted}>Loading live channels...</Text>
        </View>
      ) : error ? (
        <View style={styles.emptyPanel}>
          <Text style={styles.empty}>{error}</Text>
          <Button title="Try again" onPress={loadStreams} />
        </View>
      ) : streams.length === 0 ? (
        <View style={styles.emptyPanel}>
          <MaterialIcons name="live-tv" size={28} color={colors.muted} />
          <Text style={styles.empty}>
            No live channels available right now.
          </Text>
        </View>
      ) : (
        <View style={styles.liveGrid}>
          {streams.map((item: any) => (
            <Pressable
              key={String(item.id)}
              onPress={() => openVideoWithAd(navigation, item.id)}
              style={styles.liveCard}
            >
              <ServerImage image={item.thumbnail || item.thumbnail_url} title={item.title} style={styles.liveImage} />
              <View style={styles.liveBadge}>
                <MaterialIcons name="radio" size={12} color={colors.text} />
                <Text style={styles.liveBadgeText}>DEV DARSHAN LIVE</Text>
              </View>
              <View style={styles.livePlay}>
                <MaterialIcons
                  name="play-arrow"
                  size={22}
                  color={colors.text}
                />
              </View>
              <Text numberOfLines={2} style={styles.cardTitle}>
                {item.title}
              </Text>
              <Text style={styles.viewCount}>
                <MaterialIcons
                  name="visibility"
                  size={12}
                  color={colors.muted}
                />{' '}
                {item.total_views || 0} views
              </Text>
            </Pressable>
          ))}
        </View>
      )}
    </PullRefreshScrollView>
  );
};
const Section = ({ title }: any) => <Text style={styles.section}>{title}</Text>;
const VideoDetails = ({ route, navigation }: any) => {
  const videoId = route.params?.id;
  const [video, setVideo] = useState<any>();
  const [related, setRelated] = useState<any[]>([]);
  const [error, setError] = useState('');
  const [favorite, setFavorite] = useState(false);
  const [favoriteLoading, setFavoriteLoading] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const [pictureInPicture, setPictureInPicture] = useState(false);
  useEffect(() => {
    const prepareSubscription = DeviceEventEmitter.addListener(
      'preparePictureInPicture',
      () => {
        setPictureInPicture(true);
        setFullscreen(false);
        NativeModules.ScreenOrientation?.setPortrait();
      },
    );
    const subscription = DeviceEventEmitter.addListener(
      'pictureInPictureChanged',
      (active: boolean) => {
        setPictureInPicture(active);
        if (active) {
          setFullscreen(false);
          NativeModules.ScreenOrientation?.setPortrait();
        }
      },
    );
    const fullscreenSubscription = DeviceEventEmitter.addListener(
      'openVideoFullscreen',
      () => {
        setPictureInPicture(false);
        NativeModules.ScreenOrientation?.setLandscape();
        setFullscreen(true);
      },
    );
    return () => {
      prepareSubscription.remove();
      subscription.remove();
      fullscreenSubscription.remove();
    };
  }, []);
  useEffect(() => {
    NativeModules.ScreenOrientation?.setPictureInPictureEnabled(playing);
    return () => NativeModules.ScreenOrientation?.setPictureInPictureEnabled(false);
  }, [playing]);
  const exitFullscreen = () => {
    setFullscreen(false);
    NativeModules.ScreenOrientation?.setPortrait();
  };
  useEffect(() => () => NativeModules.ScreenOrientation?.setPortrait(), []);
  const loadVideo = useCallback((showLoading = true) => {
    if (!videoId) {
      setError('Video ID is missing.');
      return Promise.resolve();
    }
    if (showLoading) setVideo(undefined);
    setError('');
    return Promise.all([
      contentApi.video(videoId),
      contentApi.videos(),
      userApi.favorites(),
    ])
      .then(([videoResponse, videosResponse, favoritesResponse]) => {
        const current = videoResponse.data?.video || videoResponse.data;
        setVideo(current);
        const favoriteItems = Array.isArray(favoritesResponse.data?.favorites)
          ? favoritesResponse.data.favorites
          : Array.isArray(favoritesResponse.data)
            ? favoritesResponse.data
            : [];
        const alreadyFavorite = favoriteItems.some((item: any) => {
          const favoriteVideoId =
            item.video_id ?? item.videoId ?? item.video?.id;
          return Number(favoriteVideoId) === Number(videoId);
        });
        setFavorite(
          alreadyFavorite ||
          Boolean(current?.is_favorite || current?.is_favorited),
        );
        const allVideos = Array.isArray(videosResponse.data?.videos)
          ? videosResponse.data.videos
          : [];
        setRelated(
          allVideos
            .filter(
              (item: any) =>
                Number(item.id) !== Number(videoId) &&
                Number(item.category_id) === Number(current?.category_id),
            )
            .slice(0, 6),
        );
      })
      .catch(() => {
        if (showLoading) setError('Unable to load this darshan.');
        else toast('Unable to refresh this darshan.');
      });
  }, [videoId]);
  useEffect(() => {
    loadVideo();
  }, [loadVideo]);
  const thumbnail = mediaUrl(video?.thumbnail || video?.thumbnail_url);
  const play = () => {
    if (!video?.embed_url && !video?.youtube_id && !video?.youtube_url) {
      toast('Video link is unavailable');
      return;
    }
    setPlaying(true);
  };
  const youtubeId = video?.youtube_id;
  const youtubeUrlId = String(video?.youtube_url || video?.embed_url || '').match(
    /(?:youtube\.com\/(?:watch\?v=|embed\/)|youtu\.be\/)([^?&/]+)/i,
  )?.[1];
  const resolvedYoutubeId = youtubeId || youtubeUrlId;
  const playerUrl = resolvedYoutubeId
    ? `https://www.youtube.com/embed/${resolvedYoutubeId}?autoplay=1&mute=0&controls=1&fs=1&rel=0&loop=1&playlist=${resolvedYoutubeId}&playsinline=1&iv_load_policy=3&origin=https%3A%2F%2Fdevdarshanlive.com`
    : video?.embed_url || '';
  const pictureInPicturePlayerUrl = resolvedYoutubeId
    ? `https://www.youtube.com/embed/${resolvedYoutubeId}?autoplay=1&mute=0&controls=0&fs=0&rel=0&loop=1&playlist=${resolvedYoutubeId}&playsinline=1&disablekb=1&iv_load_policy=3&origin=https%3A%2F%2Fdevdarshanlive.com`
    : playerUrl;
  const createPlayerSource = (url: string) => resolvedYoutubeId
    ? {
      html: `<html><head><meta name="viewport" content="width=device-width, initial-scale=1.0" /><style>html,body,iframe{margin:0;width:100%;height:100%;border:0;background:#000;overflow:hidden;}</style></head><body><iframe src="${url}" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe></body></html>`,
      baseUrl: 'https://devdarshanlive.com/',
    }
    : { uri: url };
  const playerSource = createPlayerSource(playerUrl);
  const pictureInPicturePlayerSource = createPlayerSource(pictureInPicturePlayerUrl);
  const toggleFavorite = async () => {
    if (!video?.id || favoriteLoading) return;
    setFavoriteLoading(true);
    try {
      const response = await userApi.toggleFavorite(video.id);
      const result = response.data?.[0] || response.data;
      setFavorite(Boolean(result?.favorited));
      toast(result?.message || (result?.favorited ? 'Added to favorites' : 'Removed from favorites'));
    } catch {
      toast('Unable to update favorite');
    } finally {
      setFavoriteLoading(false);
    }
  };
  return (
    <>
    <PullRefreshScrollView
      onRefresh={() => loadVideo(false)}
      stickyHeaderIndices={pictureInPicture ? undefined : [0]}
      style={[styles.screen, styles.stickyScreen, pictureInPicture && styles.pictureInPictureScreen]}
      contentContainerStyle={pictureInPicture ? styles.pictureInPictureContent : styles.videoContent}
      showsVerticalScrollIndicator={false}
      scrollEnabled={!pictureInPicture}
    >
      {!pictureInPicture && <Header />}
      {error ? (
        <View style={styles.emptyPanel}>
          <Text style={styles.empty}>{error}</Text>
          <Button title="Try again" onPress={() => navigation.goBack()} />
        </View>
      ) : !video ? (
        <View style={styles.loading}>
          <ActivityIndicator color={colors.gold} />
          <Text style={styles.muted}>Loading darshan...</Text>
        </View>
      ) : (
        <>
          <Pressable onPress={!playing ? play : undefined} style={pictureInPicture ? styles.pictureInPictureFrame : styles.playerFrame}>
            {playing && !fullscreen ? <WebView key={pictureInPicture ? 'pip-player' : 'inline-player'} source={pictureInPicture ? pictureInPicturePlayerSource : playerSource} pointerEvents={pictureInPicture ? 'none' : 'auto'} style={styles.playerImage} javaScriptEnabled domStorageEnabled thirdPartyCookiesEnabled allowsFullscreenVideo mediaPlaybackRequiresUserAction={false} allowsInlineMediaPlayback originWhitelist={['*']} onShouldStartLoadWithRequest={request => request.url.includes('/embed/') || request.url === 'about:blank'} onError={() => toast('This live stream cannot play inside the app')} /> : thumbnail && (
              <ServerImage image={thumbnail} title={video?.title} style={styles.playerImage} />
            )}
            {!playing && <><View style={styles.playerShade} /><View style={styles.playCircle}><MaterialIcons name="play-arrow" size={42} color={colors.text} /></View></>}
            {!pictureInPicture && <View style={styles.playerLive}>
              <MaterialIcons name="radio" size={13} color={colors.text} />
              <Text style={styles.playerLiveText}>
                {Number(video.is_live) === 1 ? 'LIVE' : 'WATCH'}
              </Text>
            </View>}
            {playing && !pictureInPicture && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Full screen video"
                onPress={() => {
                  NativeModules.ScreenOrientation?.setLandscape();
                  setFullscreen(true);
                }}
                style={styles.playerFullscreenButton}
              >
                <MaterialIcons name="fullscreen" size={28} color={colors.text} />
              </Pressable>
            )}
          </Pressable>
          {!pictureInPicture && <>
          <View style={styles.videoTitleRow}>
            <Text style={styles.videoTitle}>{video.title}</Text>
            <Pressable
              disabled={favoriteLoading}
              onPress={toggleFavorite}
              style={styles.favoriteButton}
            >
              <MaterialIcons
                name={favoriteLoading ? 'hourglass-empty' : favorite ? 'favorite' : 'favorite-border'}
                size={24}
                color={favorite ? colors.gold : colors.muted}
              />
            </Pressable>
          </View>
          <View style={styles.videoMeta}>
            <Text style={styles.metaText}>
              <MaterialIcons name="visibility" size={14} color={colors.muted} />{' '}
              {video.total_views || 0} views
            </Text>
            <Text style={styles.metaDot}>•</Text>
            <Text style={styles.metaText}>
              {video.Category?.category_name ||
                video.category?.name ||
                'Devotion'}
            </Text>
            <Text style={styles.metaDot}>•</Text>
            <Text style={styles.liveMeta}>
              {Number(video.is_live) === 1 ? 'LIVE' : 'VIDEO'}
            </Text>
          </View>
          <View style={styles.detailsCard}>
            <Text style={styles.detailsHeading}>DARSHAN DETAILS</Text>
            <Text style={styles.detailsText}>
              {video.description || video.title}
            </Text>
          </View>
          <Text style={styles.relatedHeading}>Related Darshans</Text>
          {related.length > 0 ? (
            <View style={styles.relatedGrid}>
              {related.map((item: any) => (
                <Pressable
                  key={String(item.id)}
                  onPress={() => navigation.push('Video', { id: item.id })}
                  style={styles.relatedCard}
                >
                  <ServerImage image={item.thumbnail || item.thumbnail_url} title={item.title} style={styles.relatedImage} />
                  <Text numberOfLines={2} style={styles.cardTitle}>
                    {item.title}
                  </Text>
                </Pressable>
              ))}
            </View>
          ) : (
            <Text style={styles.relatedEmpty}>
              No related videos found in this category.
            </Text>
          )}
          </>}
        </>
      )}
    </PullRefreshScrollView>
    <Modal
      visible={fullscreen}
      animationType="fade"
      onRequestClose={exitFullscreen}
      statusBarTranslucent
    >
      <StatusBar hidden={fullscreen} />
      <View style={styles.fullscreenPlayer}>
        {fullscreen && <WebView source={playerSource} style={styles.fullscreenWebView} javaScriptEnabled domStorageEnabled thirdPartyCookiesEnabled allowsFullscreenVideo mediaPlaybackRequiresUserAction={false} allowsInlineMediaPlayback originWhitelist={['*']} onShouldStartLoadWithRequest={request => request.url.includes('/embed/') || request.url === 'about:blank'} onError={() => toast('This live stream cannot play inside the app')} />}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Exit full screen"
          onPress={exitFullscreen}
          style={styles.fullscreenCloseButton}
        >
          <MaterialIcons name="fullscreen-exit" size={30} color={colors.text} />
        </Pressable>
      </View>
    </Modal>
    </>
  );
};
const Contact = () => {
  const [form, setForm] = useState({ name: '', phone: '', message: '' });
  const [result, setResult] = useState('');
  return (
    <ScrollView style={styles.screen}>
      <Header title="Contact support" />
      {Object.entries(form).map(([key, value]) => (
        <TextInput
          key={key}
          placeholder={key}
          placeholderTextColor={colors.muted}
          value={value}
          onChangeText={v => setForm(f => ({ ...f, [key]: v }))}
          style={[styles.input, key === 'message' && styles.multiline]}
          multiline={key === 'message'}
        />
      ))}
      <Button
        title="Send enquiry"
        onPress={async () => {
          try {
            await userApi.contact(form);
            setResult('Thanks — support has received your message.');
          } catch {
            setResult('Unable to send enquiry right now.');
          }
        }}
      />
      <Text style={styles.subtitle}>{result}</Text>
    </ScrollView>
  );
};
const Policy = ({ title }: any) => (
  <ScrollView style={styles.screen} contentContainerStyle={styles.policyContent}>
    <Header title={title} />
    {title === 'Terms and Conditions' ? <>
      <Text style={styles.policyHero}>Terms & Conditions</Text>
      <Text style={styles.policyDate}>Effective Date: November 13, 2026</Text>
      <Text style={styles.policyIntro}>Welcome to DevDarshanLive. By accessing or using our platform at https://devdarshanlive.com, you agree to comply with and be bound by these Terms & Conditions.</Text>
      {[
        ['1. Our Service', 'DevDarshanLive provides devotional live streams, digital premium subscriptions, physical products, home delivery, and store pickup. Premium users receive ad-free access while their paid or trial entitlement is active.'],
        ['2. Account Responsibility', 'If you register an account, you are solely responsible for maintaining account and password confidentiality, providing accurate, complete, and current information, and protecting your credentials from unauthorized access.'],
        ['3. Subscriptions', 'Premium subscriptions and introductory trials are billed or authorized through the payment method shown at checkout. Ad-free access begins after payment or subscription authorization is confirmed and continues until the recorded expiry date. Cancelling stops future charges; current paid access continues until expiry.'],
        ['4. Products and pickup', 'Physical products may be delivered to the address entered at checkout or collected from the selected active store. Pickup orders use payment confirmation, preparation, ready, and picked-up statuses. Users must provide accurate contact and delivery details and collect orders using the displayed pickup token.'],
        ['5. Acceptable Use', 'Users must not share account credentials, redistribute, record, download, or re-broadcast premium content without permission; attempt to hack, exploit, or disrupt platform systems; or use automated scripts, spiders, or scrapers to access the service. Violations may result in immediate suspension or permanent account termination.'],
        ['6. Intellectual Property', 'All videos, streams, logo assets, designs, templates, trademarks, graphics, and server structures belong to DevDarshanLive or their respective content partners and temples. Unauthorized reproduction, modification, translation, or distribution is prohibited.'],
        ['7. Service Availability', 'Temporary downtime may occur due to maintenance, technical errors, local internet disruptions, power shortages, payment-provider issues, or third-party stream interruptions. We do not guarantee uninterrupted availability of all temple feeds at all hours.'],
        ['8. Limitation of Liability', 'DevDarshanLive and its operators shall not be liable for indirect, incidental, special, or consequential damages resulting from the use of, or inability to use, the service, subject to applicable law.'],
        ['9. Changes', 'We reserve the right to modify these Terms & Conditions at any time. Continued use of the service after an update indicates acceptance of the revised terms.'],
      ].map(([heading, body]) => <View key={heading} style={styles.policySection}><Text style={styles.policyHeading}>{heading}</Text><Text style={styles.policyText}>{body}</Text></View>)}
      <View style={styles.policyContact}><Text style={styles.policyHeading}>Queries?</Text><Text style={styles.policyText}>Email Support: support@devdarshanlive.com</Text></View>
    </> : title === 'Privacy Policy' ? <>
      <Text style={styles.policyHero}>Privacy Policy</Text>
      <Text style={styles.policyDate}>Effective Date: November 13, 2026</Text>
      <Text style={styles.policyIntro}>Welcome to DevDarshanLive ("we", "our", or "us"). Your privacy is extremely important to us. This Privacy Policy explains how we collect, use, and protect your information when you use our platform at https://devdarshanlive.com/.</Text>
      {[
        ['1. Information We Collect', 'We may collect the following information to provide and improve our services:\n\n- Full name, email address, and mobile number\n- Delivery address and store-pickup details\n- Order, pickup token, payment receipt, and subscription details\n- Device, operating-system, advertising, crash, and usage information used by the app and advertising SDKs\n- IP address and website/app analytics'],
        ['2. How We Use Your Information', 'We use the collected information for purposes including:\n\n- Creating and managing your user account\n- Processing subscription payments and validating credentials\n- Providing high-quality, ad-free premium streaming feeds\n- Improving website and stream performance metrics\n- Sending critical service notifications and account updates\n- Responding to customer support requests and queries\n- Preventing fraudulent transactions and unauthorized platform usage'],
        ['3. Payment Information', 'Web and physical-product payments may be processed through Razorpay. We do not store your debit card, credit card, UPI PIN, or net-banking credentials on our servers. Payment providers and, where applicable, Google Play Billing process payment details under their own terms and security controls.'],
        ['4. Local Authentication Storage', 'We store a signed authentication token in your browser\'s local storage to:\n\n- Keep you securely logged into your account\n- Remember your viewing preferences and settings\n\nSigning out removes the stored token from this browser. Clearing site data also signs you out.'],
        ['5. Data Security', 'We implement industry-standard technical and organizational security measures to secure your personal information against unauthorized access, modification, exposure, or loss. However, please be aware that no method of transmission over the internet is 100% secure.'],
        ['6. Third-Party Services', 'We utilize third-party vendors for payment processing, stream optimization, cloud hosting, and support ticketing. These providers have access to your data only to perform specified tasks on our behalf and are bound by their own privacy terms.'],
        ['7. Your Rights', 'Depending on your location, you may have the following rights regarding your personal data:\n\n- Accessing the data we hold about you\n- Requesting corrections to inaccurate data\n- Requesting account and data deletion (subject to legal obligations)\n- Contacting us with any privacy concerns'],
        ['8. Account and Data Deletion', 'Delete your account from the profile section while signed in. If you cannot access the app, email support@devdarshanlive.com from your registered email address. We delete associated personal data, except information retained for legal, fraud-prevention, or payment-record requirements.'],
        ['9. Changes to this Policy', 'We reserve the right to update this Privacy Policy at any time. Any changes will be posted on this page with an updated effective date.'],
      ].map(([heading, body]) => <View key={heading} style={styles.policySection}><Text style={styles.policyHeading}>{heading}</Text><Text style={styles.policyText}>{body}</Text></View>)}
      <View style={styles.policyContact}><Text style={styles.policyHeading}>Contact Us</Text><Text style={styles.policyText}>Website: https://devdarshanlive.com/\nEmail Support: support@devdarshanlive.com</Text></View>
    </> : title === 'Shipping & Delivery' ? <>
      <Text style={styles.policyHero}>Shipping & Delivery</Text>
      <Text style={styles.policyDate}>Effective Date: November 13, 2026</Text>
      <Text style={styles.policyIntro}>Welcome to DevDarshanLive. Please find details regarding the delivery of our services below.</Text>
      {[
        ['1. Product Delivery and Store Pickup', 'DevDarshanLive offers digital subscriptions and physical products. Physical products may be delivered to the checkout address or collected from the selected store.'],
        ['2. Digital Subscription Activation', 'Premium and ad-free access begins after payment or subscription authorization is confirmed. Reconciliation delays may require up to 24 hours; contact support with the order number if access is not updated.'],
        ['3. Physical Delivery', 'Delivery charges, if any, are shown before payment. Pickup orders do not require courier delivery. Store address, contact details, opening hours, and pickup token are shown in order details.'],
        ['4. Pickup Status', 'Pickup orders move through awaiting payment, preparing, ready, and picked-up statuses. Collect the order using the pickup token and follow the selected store hours.'],
        ['5. Support', 'For delivery, pickup, payment, or activation problems, contact support@devdarshanlive.com with your order number, registered phone number, and full name.'],
      ].map(([heading, body]) => <View key={heading} style={styles.policySection}><Text style={styles.policyHeading}>{heading}</Text><Text style={styles.policyText}>{body}</Text></View>)}
      <View style={styles.policyContact}><Text style={styles.policyHeading}>Need help?</Text><Text style={styles.policyText}>Email Support: support@devdarshanlive.com</Text></View>
    </> : title === 'Refund & Cancellation' ? <>
      <Text style={styles.policyHero}>Refund & Cancellation</Text>
      <Text style={styles.policyDate}>Effective Date: November 13, 2026</Text>
      <Text style={styles.policyIntro}>Thank you for subscribing to DevDarshanLive. Since our platform delivers digital subscription services and grants instant access to premium ad-free live streaming, the following policy applies.</Text>
      {[
        ['1. Refund Policy', 'Once a subscription payment has been successfully completed and premium access has been activated, the payment is generally non-refundable.'],
        ['Exceptional circumstances', 'We will only consider refund requests in exceptional circumstances, which include: Duplicate payment transactions for the same plan within the same billing period; Technical failures during verification resulting in double charges; Failure to grant premium privileges despite successful payment verification due to a system issue.'],
        ['Refund review', 'Refund approvals are made solely at the discretion of DevDarshanLive after review and verification of our payment logs. Approved refunds will be processed back to the original payment source within 5-7 business days.'],
        ['2. Cancellation Policy', 'Users can choose to cancel future recurring subscriptions (if applicable) at any time. You can request cancellation through: Your account settings page (Manage membership); Contacting our billing support directly via email. Cancellation stops future billing charges but does not issue a refund for the current billing period. You will retain premium, ad-free benefits until your current subscription validity period expires.'],
        ['3. Failed Payments', 'If a payment fails during subscription renewal or purchase, the order may remain pending or be marked failed/cancelled. Premium access follows the recorded trial, paid expiry, grace period, and successful renewal state.'],
      ].map(([heading, body]) => <View key={heading} style={styles.policySection}><Text style={styles.policyHeading}>{heading}</Text><Text style={styles.policyText}>{body}</Text></View>)}
      <View style={styles.policyContact}><Text style={styles.policyHeading}>Request Support</Text><Text style={styles.policyText}>Email: support@devdarshanlive.com</Text></View>
    </> : <Text style={styles.policy}>{`Please review the latest ${title} for Dev Darshan Live. This screen is intentionally scrollable and will use the published policy content supplied by the service in the next content-sync pass.`}</Text>}
  </ScrollView>
);
const PrivacyScreen = () => <Policy title="Privacy Policy" />;
const TermsScreen = () => <Policy title="Terms and Conditions" />;
const ShippingScreen = () => <Policy title="Shipping & Delivery" />;
const RefundScreen = () => <Policy title="Refund & Cancellation" />;
const ProfileDrawerContent = ({
  navigation,
  stackNavigation,
  onLogout,
}: any) => {
  const navigateTo = (screen: string) => {
    stackNavigation.navigate(screen);
    navigation.closeDrawer();
  };
  return (
    <View style={styles.drawerContent}>
      <Text style={styles.drawerTitle}>Profile menu</Text>
      <Pressable style={styles.drawerItem} onPress={() => navigateTo('Notifications')}>
        <MaterialIcons name="notifications-none" size={21} color={colors.muted} />
        <Text style={styles.drawerItemText}>Notifications</Text>
      </Pressable>
      <Pressable style={styles.drawerItem} onPress={() => navigateTo('Subscription')}>
        <MaterialIcons name="workspace-premium" size={21} color={colors.gold} />
        <Text style={styles.drawerItemText}>Subscription</Text>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Open cart"
        style={styles.drawerItem}
        onPress={() => navigateTo('Cart')}
      >
        <MaterialIcons name="shopping-cart" size={21} color={colors.muted} />
        <Text style={styles.drawerItemText}>Cart</Text>
      </Pressable>
      <Pressable style={styles.drawerItem} onPress={() => navigateTo('Privacy')}>
        <MaterialIcons name="privacy-tip" size={21} color={colors.muted} />
        <Text style={styles.drawerItemText}>Privacy Policy</Text>
      </Pressable>
      <Pressable style={styles.drawerItem} onPress={() => navigateTo('Shipping')}>
        <MaterialIcons name="local-shipping" size={21} color={colors.muted} />
        <Text style={styles.drawerItemText}>Shipping & Delivery</Text>
      </Pressable>
      <Pressable style={styles.drawerItem} onPress={() => navigateTo('Refund')}>
        <MaterialIcons name="currency-exchange" size={21} color={colors.muted} />
        <Text style={styles.drawerItemText}>Refund & Cancellation</Text>
      </Pressable>
      <Pressable style={styles.drawerItem} onPress={() => navigateTo('Terms')}>
        <MaterialIcons name="description" size={21} color={colors.muted} />
        <Text style={styles.drawerItemText}>Terms and Conditions</Text>
      </Pressable>
      <Pressable style={styles.drawerItem} onPress={() => navigateTo('Contact')}>
        <MaterialIcons name="support-agent" size={21} color={colors.muted} />
        <Text style={styles.drawerItemText}>Contact & Support</Text>
      </Pressable>
      <Pressable
        style={[styles.drawerItem, styles.drawerLogout]}
        onPress={() => {
          navigation.closeDrawer();
          onLogout();
        }}
      >
        <MaterialIcons name="logout" size={21} color={colors.muted} />
        <Text style={styles.drawerItemText}>Logout</Text>
      </Pressable>
    </View>
  );
};
// Kept as the full drawer implementation for devices where native drawer scenes render correctly.
// eslint-disable-next-line @typescript-eslint/no-unused-vars
const ProfileTab = ({ onLogout, navigation }: any) => (
  <ProfileDrawer.Navigator
    screenOptions={{ headerShown: false, drawerPosition: 'left' }}
    drawerContent={({ navigation: drawerNavigation }: any) => (
      <ProfileDrawerContent
        navigation={drawerNavigation}
        stackNavigation={navigation}
        onLogout={onLogout}
      />
    )}
  >
    <ProfileDrawer.Screen name="ProfileHome">
      {({ navigation: drawerNavigation }: any) => (
        <Profile
          onLogout={onLogout}
          navigation={navigation}
          drawerNavigation={drawerNavigation}
        />
      )}
    </ProfileDrawer.Screen>
  </ProfileDrawer.Navigator>
);
const Products = ({ navigation }: any) => {
  const [items, setItems] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [search, setSearch] = useState('');
  const [categoryId, setCategoryId] = useState<number | null>(null);
  const [featuredOnly, setFeaturedOnly] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [addingProduct, setAddingProduct] = useState<number | null>(null);
  const loadProducts = (showLoading = true) => {
    if (showLoading) setLoading(true);
    setError('');
    return Promise.all([
      shopApi.products({ active: true, limit: 20, offset: 0 }),
      shopApi.categories(),
    ])
      .then(([productsResponse, categoriesResponse]) => {
        setItems(
          Array.isArray(productsResponse.data?.products)
            ? productsResponse.data.products
            : Array.isArray(productsResponse.data)
              ? productsResponse.data
              : [],
        );
        setCategories(
          Array.isArray(categoriesResponse.data?.categories)
            ? categoriesResponse.data.categories
            : Array.isArray(categoriesResponse.data)
              ? categoriesResponse.data
              : [],
        );
      })
      .catch(() => {
        if (showLoading) setError('Unable to load products right now.');
        else toast('Unable to refresh products.');
      })
      .finally(() => {
        if (showLoading) setLoading(false);
      });
  };
  useEffect(() => {
    loadProducts();
  }, []);
  const filteredItems = items.filter(item => {
    const query = search.trim().toLowerCase();
    const matchesSearch =
      !query ||
      `${item.name || ''} ${item.description || ''}`
        .toLowerCase()
        .includes(query);
    const matchesCategory =
      categoryId === null || Number(item.category_id) === categoryId;
    return (
      matchesSearch &&
      matchesCategory &&
      (!featuredOnly || Boolean(item.featured))
    );
  });
  const addToCart = async (item: any) => {
    setAddingProduct(Number(item.id));
    try {
      await shopApi.add(Number(item.id));
      toast('Product added to cart');
    } catch {
      toast('Unable to add product');
    } finally {
      setAddingProduct(null);
    }
  };
  return (
    <PullRefreshScrollView
      onRefresh={() => loadProducts(false)}
      stickyHeaderIndices={[0]}
      style={[styles.screen, styles.stickyScreen]}
      contentContainerStyle={styles.storeContent}
      showsVerticalScrollIndicator={false}
    >
      <Header />
      <AdBanner />
      <View style={styles.storeTitleRow}>
        <View>
          <Text style={styles.eyebrow}>STORE</Text>
          <Text style={styles.storeTitle}>Devotional Products</Text>
        </View>
        <Pressable
          onPress={() => navigation.navigate('Cart')}
          style={styles.cartButton}
        >
          <MaterialIcons name="shopping-cart" size={17} color={colors.gold} />
          <Text style={styles.cartButtonText}>View Cart</Text>
        </Pressable>
      </View>
      <View style={styles.filterPanel}>
        <View style={styles.searchBox}>
          <MaterialIcons name="search" size={19} color={colors.muted} />
          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder="Search products"
            placeholderTextColor={colors.muted}
            style={styles.searchInput}
          />
        </View>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterRow}
        >
          <Pressable
            onPress={() => setCategoryId(null)}
            style={[
              styles.filterChip,
              categoryId === null && styles.filterChipActive,
            ]}
          >
            <Text
              style={[
                styles.filterChipText,
                categoryId === null && styles.filterChipTextActive,
              ]}
            >
              All
            </Text>
          </Pressable>
          {categories.map(category => (
            <Pressable
              key={String(category.id)}
              onPress={() => setCategoryId(Number(category.id))}
              style={[
                styles.filterChip,
                categoryId === Number(category.id) && styles.filterChipActive,
              ]}
            >
              <Text
                numberOfLines={1}
                style={[
                  styles.filterChipText,
                  categoryId === Number(category.id) &&
                  styles.filterChipTextActive,
                ]}
              >
                {category.name}
              </Text>
            </Pressable>
          ))}
        </ScrollView>
        <Pressable
          onPress={() => setFeaturedOnly(value => !value)}
          style={styles.featuredToggle}
        >
          <MaterialIcons
            name={featuredOnly ? 'check-box' : 'check-box-outline-blank'}
            size={18}
            color={featuredOnly ? colors.gold : colors.muted}
          />
          <Text style={styles.featuredToggleText}>Featured products only</Text>
        </Pressable>
      </View>
      {loading ? (
        <View style={styles.loading}>
          <ActivityIndicator color={colors.gold} />
          <Text style={styles.muted}>Loading products...</Text>
        </View>
      ) : error ? (
        <View style={styles.emptyPanel}>
          <Text style={styles.empty}>{error}</Text>
          <Button
            title="Try again"
            onPress={() => {
              setLoading(true);
              setError('');
              Promise.all([
                shopApi.products({ active: true, limit: 20, offset: 0 }),
                shopApi.categories(),
              ])
                .then(([productsResponse, categoriesResponse]) => {
                  setItems(
                    Array.isArray(productsResponse.data?.products)
                      ? productsResponse.data.products
                      : [],
                  );
                  setCategories(
                    Array.isArray(categoriesResponse.data?.categories)
                      ? categoriesResponse.data.categories
                      : [],
                  );
                })
                .catch(() => setError('Unable to load products right now.'))
                .finally(() => setLoading(false));
            }}
          />
        </View>
      ) : filteredItems.length === 0 ? (
        <View style={styles.emptyPanel}>
          <MaterialIcons name="inventory-2" size={28} color={colors.muted} />
          <Text style={styles.empty}>No products match your filters.</Text>
        </View>
      ) : (
        <View style={styles.productGrid}>
          {filteredItems.map(item => {
            const price = item.offer_price ?? item.price;
            const hasOffer =
              item.isOfferAvailable || item.allow_one_rupee_offer;
            return (
              <View key={String(item.id)} style={styles.storeCard}>
                <Pressable
                  onPress={() =>
                    navigation.navigate('Product', { id: item.id })
                  }
                >
                  <View style={styles.productImageWrap}>
                    {item.image || item.imageUrl ? (
                      <ServerImage image={item.image || item.imageUrl} title={item.name} style={styles.productImage} />
                    ) : (
                      <MaterialIcons name="spa" size={54} color={colors.gold} />
                    )}
                    {hasOffer && (
                      <Text style={styles.offerBadge}>₹1 today</Text>
                    )}
                  </View>
                  <View style={styles.productInfo}>
                    <Text style={styles.storeProductName}>{item.name}</Text>
                    <Text numberOfLines={3} style={styles.productDescription}>
                      {item.short_description ||
                        item.description ||
                        'A devotional product made with care.'}
                    </Text>
                    <Text style={styles.storePrice}>
                      ₹{Number(price || 0).toFixed(2)}
                    </Text>
                    {hasOffer && (
                      <Text style={styles.subscriptionLine}>
                        ₹{item.recurringAmount || 499}.00 every year after{' '}
                        {item.trialDays || 7} days
                      </Text>
                    )}
                    <View style={styles.stockRow}>
                      <Text style={styles.stockText}>
                        {item.stock > 0
                          ? `${item.stock} in stock`
                          : 'Out of stock'}
                      </Text>
                      <Text numberOfLines={1} style={styles.categoryLabel}>
                        {item.category?.name || 'Product'}
                      </Text>
                    </View>
                  </View>
                </Pressable>
                <View style={styles.productActions}>
                  <Pressable
                    disabled={item.stock === 0 || addingProduct === item.id}
                    onPress={() => addToCart(item)}
                    style={[
                      styles.addButton,
                      item.stock === 0 && styles.disabledButton,
                    ]}
                  >
                    <MaterialIcons
                      name="shopping-cart"
                      size={16}
                      color="#18181B"
                    />
                    <Text style={styles.addButtonText}>
                      {addingProduct === item.id ? 'Adding...' : 'Add to Cart'}
                    </Text>
                  </Pressable>
                  <Pressable
                    onPress={() =>
                      navigation.navigate('Product', { id: item.id })
                    }
                    style={styles.detailsButton}
                  >
                    <Text style={styles.detailsButtonText}>Details</Text>
                  </Pressable>
                </View>
              </View>
            );
          })}
        </View>
      )}
    </PullRefreshScrollView>
  );
};
const Product = ({ route }: any) => {
  const [product, setProduct] = useState<any>();
  const [added, setAdded] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    shopApi
      .product(route.params.id)
      .then(response => setProduct(response.data?.product || response.data))
      .catch(() => setError('Unable to load product details.'));
  }, [route.params.id]);
  const add = async () => {
    setLoading(true);
    try {
      await shopApi.add(Number(route.params.id));
      setAdded(true);
      toast('Product added to cart');
    } catch {
      toast('Unable to add product');
    } finally {
      setLoading(false);
    }
  };
  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.productDetailContent}>
      <Header title="Product details" />
      {error ? <Text style={styles.error}>{error}</Text> : !product ? (
        <View style={styles.loading}><ActivityIndicator color={colors.gold} /><Text style={styles.muted}>Loading product...</Text></View>
      ) : <>
        {product.image || product.imageUrl ? <ServerImage image={product.image || product.imageUrl} title={product.name} style={styles.productDetailImage} /> : null}
        <Text style={styles.hero}>{product.name}</Text>
        <Text style={styles.storePrice}>₹{Number(product.price || 0).toFixed(2)}</Text>
        <Text style={styles.subtitle}>{product.description || product.short_description || 'Devotional product details.'}</Text>
        <Text style={styles.stockText}>{product.stock > 0 ? `${product.stock} in stock` : 'Out of stock'}</Text>
        <Button title={added ? 'Added to cart' : 'Add to cart'} loading={loading} onPress={add} />
      </>}
    </ScrollView>
  );
};
const Cart = ({ navigation }: any) => {
  const [cart, setCart] = useState<any>({ items: [] });
  const [error, setError] = useState('');
  const [busyItem, setBusyItem] = useState<number | null>(null);
  const load = () => {
    setError('');
    return shopApi
      .cart()
      .then(r => setCart(r.data?.cart || r.data || { items: [] }))
      .catch(() => setError('Unable to load your cart.'));
  };
  useEffect(() => {
    load();
  }, []);
  const items = Array.isArray(cart.items) ? cart.items : [];
  const remove = async (id: number) => {
    setBusyItem(id);
    try {
      await shopApi.remove(id);
      toast('Product removed from cart');
      await load();
    } catch {
      toast('Unable to remove product');
    } finally {
      setBusyItem(null);
    }
  };
  const updateQuantity = async (id: number, quantity: number) => {
    setBusyItem(id);
    try {
      await shopApi.update(id, quantity);
      toast('Cart updated');
      await load();
    } catch {
      toast('Unable to update cart');
    } finally {
      setBusyItem(null);
    }
  };
  return (
    <View style={styles.screen}>
      <Header title="Cart" />
      {error ? (
        <ScrollView
          contentContainerStyle={styles.refreshEmptyContent}
        >
          <View style={styles.emptyPanel}>
            <Text style={styles.empty}>{error}</Text>
            <Button title="Try again" onPress={load} />
          </View>
        </ScrollView>
      ) : (
        <>
          <FlatList
            data={items}
            keyExtractor={(x: any) => String(x.id)}
            contentContainerStyle={styles.list}
            renderItem={({ item }: any) => (
              <View style={styles.cartItem}>
                <ServerImage image={item.product?.image} title={item.product?.name} style={styles.cartImage} />
                <View style={styles.cartItemInfo}>
                  <Text numberOfLines={1} style={styles.cardTitle}>
                    {item.product?.name || 'Product'}
                  </Text>
                  <Text style={styles.muted}>
                    ₹{Number(item.price || item.product?.price || 0).toFixed(2)}{' '}
                    each
                  </Text>
                  <View style={styles.quantityRow}>
                    <Pressable
                      disabled={busyItem === item.id}
                      onPress={() =>
                        updateQuantity(item.id, Math.max(1, item.quantity - 1))
                      }
                      style={styles.quantityButton}
                    >
                      <Text style={styles.quantityButtonText}>−</Text>
                    </Pressable>
                    <Text style={styles.quantityText}>
                      {busyItem === item.id ? '...' : item.quantity}
                    </Text>
                    <Pressable
                      disabled={busyItem === item.id}
                      onPress={() => updateQuantity(item.id, item.quantity + 1)}
                      style={styles.quantityButton}
                    >
                      <Text style={styles.quantityButtonText}>+</Text>
                    </Pressable>
                  </View>
                </View>
                <View style={styles.cartItemRight}>
                  <Pressable
                    disabled={busyItem === item.id}
                    onPress={() => remove(item.id)}
                  >
                    <MaterialIcons
                      name="delete-outline"
                      size={18}
                      color="#EF4444"
                    />
                  </Pressable>
                  <Text style={styles.cartItemTotal}>
                    ₹
                    {Number(
                      item.itemTotal ||
                      Number(item.price || 0) * Number(item.quantity || 0),
                    ).toFixed(2)}
                  </Text>
                </View>
              </View>
            )}
            ListEmptyComponent={
              <View style={styles.emptyPanel}>
                <MaterialIcons
                  name="shopping-cart"
                  size={28}
                  color={colors.muted}
                />
                <Text style={styles.empty}>Your cart is empty.</Text>
              </View>
            }
          />
          {items.length > 0 && (
            <View style={styles.cartSummary}>
              <View style={styles.summaryRow}>
                <Text style={styles.muted}>Subtotal</Text>
                <Text style={styles.summaryValue}>
                  ₹{Number(cart.subtotal || 0).toFixed(2)}
                </Text>
              </View>
              <View style={styles.summaryRow}>
                <Text style={styles.muted}>Delivery</Text>
                <Text style={styles.summaryValue}>Free</Text>
              </View>
              <View style={styles.summaryDivider} />
              <View style={styles.summaryRow}>
                <Text style={styles.summaryTotalLabel}>Total</Text>
                <Text style={styles.summaryTotal}>
                  ₹{Number(cart.total || cart.subtotal || 0).toFixed(2)}
                </Text>
              </View>
              <Button
                title="Proceed to checkout"
                onPress={() => navigation.navigate('Checkout')}
              />
              <Button
                title="Clear all"
                secondary
                onPress={() =>
                  shopApi.clear().then(() => {
                    toast('Cart cleared');
                    return load();
                  })
                }
              />
            </View>
          )}
        </>
      )}
    </View>
  );
};
const RazorpayCheckoutScreen = ({ navigation }: any) => {
  const insets = useSafeAreaInsets();
  const [fields, setFields] = useState({
    full_name: '',
    phone: '',
    address: '',
    city: '',
    state: '',
    postal_code: '',
  });
  const [preview, setPreview] = useState<any>();
  const [paymentMode, setPaymentMode] = useState<'one_time' | 'subscription_offer'>('one_time');
  const [recurringConsent, setRecurringConsent] = useState(false);
  const [fulfillmentMode, setFulfillmentMode] = useState<'delivery' | 'store_pickup'>('delivery');
  const [stores, setStores] = useState<any[]>([]);
  const [storeId, setStoreId] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  useEffect(() => {
    Promise.all([orderApi.preview(), storeApi.list()]).then(([r, storesResponse]) => {
        setPreview(r.data);
        setStores(storesResponse.data?.stores || []);
        const options = r.data?.availablePaymentOptions || [];
        if (!options.includes('one_time') && options.includes('subscription_offer')) {
          setPaymentMode('subscription_offer');
        }
      })
      .catch(() => setError('Unable to load checkout preview.'));
  }, []);
  const authorizeRecurringPayment = async (orderId: string | number, user: any) => {
    const setupResponse = await productSubscriptionApi.setup(orderId);
    return payForProductSubscription(orderId, setupResponse.data, user);
  };
  const pay = async () => {
    if (fulfillmentMode === 'store_pickup' && !storeId) {
      setError('Select a store for pickup.');
      return;
    }
    const validationErrors = fulfillmentMode === 'store_pickup' ? {} : validateDeliveryFields(fields);
    if (Object.keys(validationErrors).length) {
      setFieldErrors(validationErrors);
      setError('Correct the highlighted delivery details.');
      return;
    }
    if (paymentMode === 'subscription_offer' && !recurringConsent) {
      setError('Confirm the recurring subscription authorization before continuing.');
      return;
    }
    setLoading(true);
    setError('');
    let createdOrderId: string | number | undefined;
    try {
      const checkoutPayload = {
        paymentMode,
        recurringConsent: paymentMode === 'subscription_offer' && recurringConsent,
        fulfillmentMode,
        storeId: storeId || null,
        shipping: {
          name: fields.full_name.trim(),
          mobile: fields.phone.replace(/[\s-]/g, ''),
          address: fields.address.trim(),
          city: fields.city.trim(),
          state: fields.state.trim(),
          pincode: fields.postal_code.trim(),
          country: 'India',
        },
      };
      const [orderResponse, profileResponse] = await Promise.all([
        orderApi.create(checkoutPayload),
        authApi.profile(),
      ]);
      const user = profileResponse.data?.user || profileResponse.data;
      const order = orderResponse.data?.order || orderResponse.data;
      createdOrderId = order?.id;
      if (orderResponse.data?.requiresMandate) {
        if (!order?.id) throw new Error('Order ID is missing. Contact support before retrying.');
        await authorizeRecurringPayment(order.id, user);
        toast('Autopay authorized. Order confirmed');
        navigation.navigate('Order', { id: order.id });
        return;
      }

      await payForOrder(orderResponse.data, user);
      toast('Payment successful');
      if (order?.id) navigation.navigate('Order', { id: order.id });
      else navigation.navigate('Main');
    } catch (e: any) {
      const resumeOrderId = e.response?.data?.resumeOrderId;
      if (e.response?.status === 409 && resumeOrderId) {
        try {
          const profileResponse = await authApi.profile();
          await authorizeRecurringPayment(
            resumeOrderId,
            profileResponse.data?.user || profileResponse.data,
          );
          toast('Recurring payment authorized');
          navigation.navigate('Main');
          return;
        } catch (resumeError: any) {
          setError(resumeError.response?.data?.message || resumeError.message || 'Unable to resume recurring authorization.');
          return;
        }
      }
      const cancelled = String(
        e?.error?.description || e?.description || e?.message || '',
      )
        .toLowerCase()
        .includes('cancel');
      setError(
        cancelled
          ? 'Payment cancelled.'
          : e.response?.data?.message || e.message || 'Payment failed.',
      );
      if (cancelled && createdOrderId) await orderApi.cancel(createdOrderId).catch(() => null);
      toast(cancelled ? 'Payment cancelled' : 'Payment failed');
    } finally {
      setLoading(false);
    }
  };
  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={{ paddingBottom: Math.max(insets.bottom, 24) + 24 }}
      keyboardShouldPersistTaps="handled"
    >
      <Header title="Checkout" />
      <Text style={styles.subtitle}>Your payment is secured by Razorpay.</Text>
      {Array.isArray(preview?.availablePaymentOptions) && (
        <View style={styles.checkoutOptions}>
          {preview.availablePaymentOptions.map((mode: 'one_time' | 'subscription_offer') => {
            const selected = paymentMode === mode;
            const isOffer = mode === 'subscription_offer';
            return (
              <Pressable
                key={mode}
                accessibilityRole="radio"
                accessibilityState={{ selected }}
                accessibilityLabel={isOffer ? 'One rupee product with recurring Premium plan' : 'Direct product purchase'}
                onPress={() => {
                  setPaymentMode(mode);
                  if (!isOffer) setRecurringConsent(false);
                }}
                style={[styles.checkoutOption, selected && styles.checkoutOptionSelected]}
              >
                <View style={styles.checkoutOptionHeader}>
                  <Text style={styles.checkoutOptionTitle}>
                    {isOffer
                      ? `₹1 today + plan after ${preview?.products?.[0]?.product?.subscription_trial_days || 30} days`
                      : 'Direct purchase'}
                  </Text>
                  <Text style={styles.checkoutOptionPrice}>₹{Number(isOffer ? preview?.products?.[0]?.offerFirstCharge || 1 : preview.total || 0).toFixed(2)}</Text>
                </View>
                <Text style={styles.checkoutOptionDescription}>
                  {isOffer
                    ? `Authorize one Autopay mandate. The product is confirmed after authentication; ₹${Number(preview?.products?.[0]?.recurringAmount || 0).toFixed(2)} is charged after ${preview?.products?.[0]?.product?.subscription_trial_days || 30} days and each selected plan cycle until cancelled.`
                    : 'Pay the full product amount once.'}
                </Text>
              </Pressable>
            );
          })}
        </View>
      )}
      {paymentMode === 'subscription_offer' && (
        <View style={styles.recurringNotice}>
          <Text style={styles.recurringNoticeTitle}>₹1 product with Autopay mandate</Text>
          <Text style={styles.recurringNoticeText}>
            Product charge today: ₹{Number(preview?.products?.[0]?.offerFirstCharge || 1).toFixed(2)}. This charge authorizes Autopay. Your bank or Razorpay may display its own authorization requirement on the mandate screen.
          </Text>
          <Pressable
            accessibilityRole="checkbox"
            accessibilityState={{ checked: recurringConsent }}
            accessibilityLabel="Authorize recurring subscription after the introductory period"
            onPress={() => setRecurringConsent(value => !value)}
            style={styles.consentRow}
          >
            <MaterialIcons name={recurringConsent ? 'check-box' : 'check-box-outline-blank'} size={26} color={colors.gold} />
            <Text style={styles.consentText}>I understand and authorize recurring charges after the introductory period. I can cancel from My Subscriptions.</Text>
          </Pressable>
        </View>
      )}
      <View style={styles.checkoutOptions}>
        <Text style={styles.sectionTitle}>Fulfillment</Text>
        {(['delivery', 'store_pickup'] as const).map(mode => (
          <Pressable key={mode} onPress={() => setFulfillmentMode(mode)} style={[styles.checkoutOption, fulfillmentMode === mode && styles.checkoutOptionSelected]} accessibilityRole="radio" accessibilityState={{ selected: fulfillmentMode === mode }}>
            <Text style={styles.checkoutOptionTitle}>{mode === 'delivery' ? 'Deliver to my address' : 'Pick up from a store'}</Text>
          </Pressable>
        ))}
        {fulfillmentMode === 'store_pickup' && (stores.length ? stores.map(store => (
          <Pressable key={String(store.id)} onPress={() => setStoreId(String(store.id))} style={[styles.checkoutOption, storeId === String(store.id) && styles.checkoutOptionSelected]} accessibilityRole="radio" accessibilityState={{ selected: storeId === String(store.id) }}>
            <Text style={styles.checkoutOptionTitle}>{store.name}</Text><Text style={styles.checkoutOptionDescription}>{store.address || store.city || 'Store pickup location'}</Text>
          </Pressable>
        )) : <Text style={styles.muted}>No pickup stores are available right now.</Text>)}
      </View>
      {Object.entries(fields).map(([key, value]) => {
        const limits: Record<string, number> = { full_name: 80, phone: 13, address: 300, city: 80, state: 80, postal_code: 6 };
        return (
          <View key={key}>
            <TextInput
              placeholder={`${key.replace('_', ' ')} *`}
              placeholderTextColor={colors.muted}
              value={value}
              maxLength={limits[key]}
              multiline={key === 'address'}
              numberOfLines={key === 'address' ? 3 : 1}
              textAlignVertical={key === 'address' ? 'top' : 'center'}
              onChangeText={nextValue => {
                const cleanedValue = key === 'postal_code' ? nextValue.replace(/\D/g, '') : nextValue;
                setFields(current => ({ ...current, [key]: cleanedValue }));
                setFieldErrors(current => ({ ...current, [key]: '' }));
                setError('');
              }}
              keyboardType={key === 'phone' ? 'phone-pad' : key === 'postal_code' ? 'numeric' : 'default'}
              style={styles.input}
              accessibilityLabel={key.replace('_', ' ')}
              accessibilityHint={fieldErrors[key] || undefined}
            />
            {!!fieldErrors[key] && <Text style={styles.error}>{fieldErrors[key]}</Text>}
            {key === 'address' && <Text style={styles.muted}>{value.length}/300 characters</Text>}
          </View>
        );
      })}
      <Text style={styles.total}>
        Payable: ₹
        {paymentMode === 'subscription_offer'
          ? Number(preview?.products?.[0]?.offerFirstCharge || 1).toFixed(2)
          : preview?.total || preview?.grandTotal || preview?.subtotal || '—'}
      </Text>
      <Button
        title={paymentMode === 'subscription_offer' ? 'Authorize Autopay & Confirm Order' : 'Pay securely with Razorpay'}
        loading={loading}
        onPress={pay}
      />
      {error && <Text style={styles.error}>{error}</Text>}
    </ScrollView>
  );
};
const Notifications = () => {
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const load = (showLoading = true) => {
    if (showLoading) setLoading(true);
    setError('');
    return userApi
      .notifications()
      .then(r =>
        setItems(
          Array.isArray(r.data?.notifications) ? r.data.notifications : [],
        ),
      )
      .catch(() => {
        if (showLoading) setError('Unable to load notifications.');
        else toast('Unable to refresh notifications.');
      })
      .finally(() => {
        if (showLoading) setLoading(false);
      });
  };
  useEffect(() => {
    load();
  }, []);
  const markRead = async (id: number) => {
    try {
      await userApi.markRead(id);
      setItems(current => current.map(item => item.id === id ? { ...item, is_read: true } : item));
    } catch {
      toast('Unable to mark notification as read');
    }
  };
  const markAllRead = async () => {
    try {
      await userApi.readAll();
      setItems(current => current.map(item => ({ ...item, is_read: true })));
    } catch {
      toast('Unable to mark notifications as read');
    }
  };
  const renderNotification = ({ item }: any) => {
    const notification = item.Notification || item.notification || item;
    return (
      <Pressable
        onPress={() => !item.is_read && markRead(item.id)}
        style={[
          styles.notificationCard,
          !item.is_read && styles.unreadNotification,
        ]}
      >
        {notification.image ? (
          <ServerImage image={notification.image} title={notification.title} style={styles.notificationImage} />
        ) : (
          <View style={styles.notificationIcon}>
            <MaterialIcons name="notifications" size={20} color={colors.gold} />
          </View>
        )}
        <View style={styles.notificationBody}>
          <View style={styles.notificationTitleRow}>
            <Text style={styles.cardTitle}>
              {notification.title || 'Notification'}
            </Text>
            {!item.is_read && <View style={styles.unreadDot} />}
          </View>
          <Text style={styles.muted}>
            {notification.message || 'You have a new update.'}
          </Text>
          <Text style={styles.notificationDate}>
            {formatUserDate(notification.created_at)}
          </Text>
        </View>
      </Pressable>
    );
  };
  return (
    <View style={styles.screen}>
      <Header title="Notifications" />
      {!loading && !error && items.length > 0 && <Button title="Mark all as read" secondary onPress={markAllRead} />}
      {loading ? (
        <View style={styles.loading}>
          <ActivityIndicator color={colors.gold} />
          <Text style={styles.muted}>Loading notifications...</Text>
        </View>
      ) : error ? (
        <ScrollView
          contentContainerStyle={styles.refreshEmptyContent}
        >
          <View style={styles.emptyPanel}>
            <Text style={styles.empty}>{error}</Text>
            <Button title="Try again" onPress={load} />
          </View>
        </ScrollView>
      ) : (
        <FlatList
          data={items}
          keyExtractor={(x: any) => String(x.id)}
          contentContainerStyle={styles.list}
          renderItem={renderNotification}
          ListEmptyComponent={
            <View style={styles.emptyPanel}>
              <MaterialIcons
                name="notifications-none"
                size={28}
                color={colors.muted}
              />
              <Text style={styles.empty}>No notifications yet.</Text>
            </View>
          }
        />
      )}
    </View>
  );
};
const getProductRecurringState = (item: any) => {
  const rawStatus = String(
    item?.recurring_status ??
    item?.razorpay_status ??
    item?.razorpay_subscription_status ??
    item?.subscription?.status ??
    item?.status ??
    'pending',
  ).trim().toLowerCase();
  const isCancelled = Boolean(item?.cancelled_at || item?.canceled_at) ||
    ['cancelled', 'canceled'].includes(rawStatus);
  if (isCancelled) {
    return { label: 'Cancelled', tone: 'cancelled', icon: 'cancel' };
  }
  if (['active', 'authenticated', 'resumed'].includes(rawStatus)) {
    return { label: 'Active', tone: 'active', icon: 'check-circle' };
  }
  const label = rawStatus
    .replace(/[_-]+/g, ' ')
    .replace(/\b\w/g, character => character.toUpperCase());
  return { label: label || 'Pending', tone: 'pending', icon: 'schedule' };
};
const Subscription = () => {
  const [headerHeight, setHeaderHeight] = useState(112);
  const [sub, setSub] = useState<any>(null);
  const [plans, setPlans] = useState<any[]>([]);
  const [productSubscriptions, setProductSubscriptions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [paying, setPaying] = useState<number | null>(null);
  const [error, setError] = useState('');
  const load = (showLoading = true) => {
    if (showLoading) setLoading(true);
    setError('');
    return Promise.all([
      subscriptionApi.current(),
      subscriptionApi.plans(),
      productSubscriptionApi.list(),
    ])
      .then(([currentResponse, plansResponse, productSubscriptionsResponse]) => {
        setSub(currentResponse.data?.subscription || null);
        setPlans(
          Array.isArray(plansResponse.data?.plans)
            ? plansResponse.data.plans
            : [],
        );
        setProductSubscriptions(
          Array.isArray(productSubscriptionsResponse.data?.subscriptions)
            ? productSubscriptionsResponse.data.subscriptions
            : [],
        );
      })
      .catch(() => {
        if (showLoading) setError('Unable to load subscription plans.');
        else toast('Unable to refresh subscription plans.');
      })
      .finally(() => {
        if (showLoading) setLoading(false);
      });
  };
  useEffect(() => {
    load();
  }, []);
  const subscribe = async (plan: any) => {
    setPaying(plan.id);
    setError('');
    try {
      const [createResponse, profileResponse] = await Promise.all([
        subscriptionApi.create(Number(plan.id)),
        authApi.profile(),
      ]);
      await payForSubscription(
        createResponse.data,
        plan,
        profileResponse.data?.user || profileResponse.data,
      );
      toast('Subscription activated');
      await load();
    } catch (e: any) {
      // Razorpay's Android SDK can report an authorization error even though
      // its webhook activates the mandate moments later. Confirm the server's
      // current subscription before surfacing a payment failure.
      for (let attempt = 0; attempt < 8; attempt += 1) {
        if (attempt > 0) {
          await new Promise<void>(resolve =>
            setTimeout(() => resolve(), 2000),
          );
        }
        try {
          const currentResponse = await subscriptionApi.current();
          const activatedSubscription = currentResponse.data?.subscription;
          if (
            activatedSubscription &&
            Number(activatedSubscription.plan_id) === Number(plan.id)
          ) {
            setSub(activatedSubscription);
            setError('');
            toast('Subscription activated');
            await load(false);
            return;
          }
        } catch {
          // Keep polling during Razorpay's short webhook processing delay.
        }
      }
      setError(
        e.response?.data?.message ||
        e.message ||
        'Subscription payment failed.',
      );
      toast('Subscription payment failed');
    } finally {
      setPaying(null);
    }
  };
  const refreshSubscription = async () => {
    setLoading(true);
    setError('');
    try {
      await subscriptionApi.reconcile({});
    } catch (reconcileError: any) {
      if (reconcileError?.response?.status !== 404) {
        setError(reconcileError?.response?.data?.message || 'Unable to reconcile the Razorpay authorization.');
      }
    }
    try {
      await load(false);
    } finally {
      setLoading(false);
    }
  };
  const activePlanId = Number(sub?.plan_id || sub?.SubscriptionPlan?.id || 0);
  const activePlan = plans.find(plan => Number(plan.id) === activePlanId);
  const activePlanPrice = activePlan
    ? Number(activePlan.price)
    : Number(sub?.SubscriptionPlan?.price ?? sub?.amount ?? 0);
  const formattedExpiry = formatUserDate(sub?.end_date);
  return (
    <View style={styles.mainTabScene}>
      <ScrollView
        style={styles.profileScroll}
        contentContainerStyle={[styles.profileContent, { paddingTop: headerHeight }]}
        showsVerticalScrollIndicator={false}
      >
      {loading ? (
        <View style={styles.loading}>
          <ActivityIndicator color={colors.gold} />
          <Text style={styles.muted}>Loading subscription plans...</Text>
        </View>
      ) : error && plans.length === 0 ? (
        <View style={styles.emptyPanel}>
          <Text style={styles.empty}>{error}</Text>
          <Button title="Try again" onPress={load} />
        </View>
      ) : (
        <>
          <Text style={[styles.hero, styles.subscriptionHero]}>
            {sub ? 'Premium active' : 'Go premium'}
          </Text>
           <Text style={styles.subtitle}>
             {sub
              ? `${activePlan?.plan_name || sub?.SubscriptionPlan?.plan_name || 'Premium'} plan is active${formattedExpiry ? ` · Expires on ${formattedExpiry}` : ''}`
              : 'Unlock premium devotional content with secure Razorpay subscription billing.'}
           </Text>
          {error && <Text style={styles.error}>{error}</Text>}
          <View style={styles.planList}>
            {plans
              .filter(plan => Number(plan.price) > 0)
              .map(plan => {
                const isCurrentPlan = Boolean(sub) && Number(plan.id) === activePlanId;
                const isLowerPlan = Boolean(sub) && !isCurrentPlan && Number(plan.price) < activePlanPrice;
                const purchaseDisabled = isCurrentPlan || isLowerPlan || paying !== null;
                return (
                <View
                  key={String(plan.id)}
                  style={[styles.planCard, isCurrentPlan && styles.activePlanCard]}
                >
                  <View style={styles.planTitleRow}>
                  <Text style={styles.planName}>{plan.plan_name}</Text>
                  {isCurrentPlan && (
                    <View style={styles.activePlanPill}>
                      <MaterialIcons name="check-circle" size={15} color="#86EFAC" />
                      <Text style={styles.activePlanPillText}>Active plan</Text>
                    </View>
                  )}
                  </View>
                  <Text style={styles.planPrice}>
                    ₹{Number(plan.price).toFixed(2)}
                  </Text>
                  <Text style={styles.planDescription}>
                    {plan.description ||
                      `${plan.duration_days || 30} days premium access.`}
                  </Text>
                  <Button
                    title={isCurrentPlan ? 'Current plan' : isLowerPlan ? 'Unavailable while current plan is active' : 'Subscribe with Razorpay'}
                    loading={paying === plan.id}
                    disabled={purchaseDisabled}
                    onPress={() => subscribe(plan)}
                  />
                </View>
                );
              })}
          </View>
          {productSubscriptions.length > 0 && (
            <View style={styles.productSubscriptionSection}>
              <Text style={styles.sectionTitle}>My product subscriptions</Text>
              {productSubscriptions.map(item => {
                const recurringState = getProductRecurringState(item);
                const normalizedStatus = String(item?.status || '').trim().toLowerCase();
                const nextChargeTime = item.next_charge_at
                  ? new Date(item.next_charge_at).getTime()
                  : Number.NaN;
                const hasCurrentSchedule = ['active', 'trialing'].includes(normalizedStatus);
                const showNextCharge = hasCurrentSchedule &&
                  Number.isFinite(nextChargeTime) &&
                  nextChargeTime > Date.now();
                return (
                  <View key={String(item.id)} style={styles.planCard}>
                    <Text style={styles.planName}>{item.Product?.name || 'Product offer plan'}</Text>
                    <Text style={styles.planDescription}>
                      ₹{Number(item.recurring_amount || 0).toFixed(2)} recurring
                      {showNextCharge
                        ? ` · Next charge ${formatUserDate(item.next_charge_at)}`
                        : recurringState.tone === 'pending'
                          ? ' · Awaiting payment authorization'
                          : hasCurrentSchedule
                            ? ' · Billing schedule awaiting update'
                          : ''}
                    </Text>
                    <View
                      accessibilityLabel={`Recurring subscription status: ${recurringState.label}`}
                      style={[
                        styles.recurringStatusPill,
                        recurringState.tone === 'cancelled'
                          ? styles.recurringStatusCancelled
                          : recurringState.tone === 'active'
                            ? styles.recurringStatusActive
                            : styles.recurringStatusPending,
                      ]}
                    >
                      <MaterialIcons
                        name={recurringState.icon}
                        size={15}
                        color={recurringState.tone === 'cancelled'
                          ? '#FCA5A5'
                          : recurringState.tone === 'active'
                            ? '#86EFAC'
                            : '#FCD34D'}
                      />
                      <Text style={[
                        styles.recurringStatusText,
                        recurringState.tone === 'cancelled'
                          ? styles.recurringStatusTextCancelled
                          : recurringState.tone === 'active'
                            ? styles.recurringStatusTextActive
                            : styles.recurringStatusTextPending,
                      ]}>
                        {recurringState.label}
                      </Text>
                    </View>
                  </View>
                );
              })}
            </View>
          )}
          <Button title="Refresh status" onPress={refreshSubscription} />
        </>
      )}
      </ScrollView>
      <View
        style={styles.subscriptionFixedHeader}
        onLayout={event => setHeaderHeight(event.nativeEvent.layout.height)}
      >
        <Header />
      </View>
    </View>
  );
};
const OrderDetails = ({ route, navigation }: any) => {
  const [order, setOrder] = useState<any>(null);
  const [orderedProduct, setOrderedProduct] = useState<any>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    Promise.all([
      orderApi.get(route.params.id),
      route.params.productId
        ? shopApi.product(route.params.productId).catch(() => null)
        : Promise.resolve(null),
    ])
      .then(([orderResponse, productResponse]) => {
        setOrder(orderResponse.data?.order || orderResponse.data);
        if (productResponse) setOrderedProduct(productResponse.data?.product || productResponse.data);
      })
      .catch(() => setError('Unable to load this order.'));
  }, [route.params.id, route.params.productId]);
  const rawLines = order?.items || order?.order_items || order?.OrderItems || [];
  const lines = rawLines.length
    ? rawLines.map((line: any, index: number) => index === 0 && orderedProduct && !line.product && !line.Product ? { ...line, product: orderedProduct } : line)
    : orderedProduct ? [{ product: orderedProduct, quantity: 1 }] : [];
  const address = order?.shipping_address || order?.delivery_address || order?.address;
  const paymentStatus = String(order?.payment_status || '').toLowerCase();
  const orderStatus = String(order?.status || '').toLowerCase();
  const statusText = paymentStatus || orderStatus || 'pending';
  const statusLabel = statusText.replace(/_/g, ' ').toUpperCase();
  const statusTone = ['paid', 'success', 'captured', 'authorized'].includes(statusText)
    ? styles.orderStatusPaid
    : ['failed', 'cancelled', 'canceled'].includes(statusText)
      ? styles.orderStatusFailed
      : ['refunded', 'partially_refunded'].includes(statusText)
        ? styles.orderStatusRefunded
        : styles.orderStatusPending;
  const paymentMessage = ['cancelled', 'canceled'].includes(paymentStatus) || ['cancelled', 'canceled'].includes(orderStatus)
    ? 'Payment cancelled by user'
    : paymentStatus === 'failed' || orderStatus === 'failed'
      ? 'Payment failed — retry required'
      : ['paid', 'success', 'captured', 'authorized'].includes(paymentStatus)
        ? 'Payment confirmed'
        : 'Awaiting Razorpay payment confirmation';
  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.orderDetailContent}>
      <View style={styles.detailHeader}>
        <Pressable onPress={() => navigation.goBack()} accessibilityLabel="Back"><MaterialIcons name="arrow-back" size={25} color={colors.text} /></Pressable>
        <Text style={styles.detailHeaderTitle}>Order Details</Text>
      </View>
      {error ? <Text style={styles.error}>{error}</Text> : !order ? (
        <View style={styles.loading}><ActivityIndicator color={colors.gold} /><Text style={styles.muted}>Loading order...</Text></View>
      ) : <>
        <View style={styles.orderSummaryCard}>
          <Text style={styles.profileEyebrow}>ORDER #{order.order_number || order.id}</Text>
          <Text style={styles.orderDetailTotal}>₹{orderAmount(order).toFixed(2)}</Text>
          <Text style={[styles.orderStatusBadge, statusTone]}>{statusLabel}</Text>
          <Text style={styles.paymentStatusMessage}>{paymentMessage}</Text>
          {!!(order.payment_reason || order.failure_reason || order.cancellation_reason) && (
            <Text style={styles.paymentStatusReason}>{order.payment_reason || order.failure_reason || order.cancellation_reason}</Text>
          )}
          <Text style={styles.mediaMetaText}>{formatUserDate(order.created_at || order.date)}</Text>
        </View>
        <Text style={styles.section}>Items</Text>
        {lines.length ? lines.map((line: any, index: number) => {
          const product = line.product || line.Product || line;
          const image = product.image || product.image_url || line.image;
          return <Pressable key={String(line.id || index)} style={styles.orderLine} onPress={() => product.id && navigation.navigate('Product', { id: product.id })}>
            <View style={styles.thumbWrap}>{image ? <ServerImage image={image} title={product.name || product.title} style={styles.thumbImage} /> : <View style={styles.thumbFallback}><MaterialIcons name="shopping-bag" size={20} color={colors.gold} /></View>}</View>
            <View style={styles.mediaBody}><Text style={styles.mediaTitle}>{product.name || product.title || 'Devotional product'}</Text><Text style={styles.mediaMetaText}>Qty: {line.quantity || 1} · ₹{Number(line.unit_price ?? line.price ?? product.price ?? 0).toFixed(2)}</Text></View>
            <MaterialIcons name="chevron-right" size={20} color={colors.muted} />
          </Pressable>;
        }) : <Text style={styles.muted}>No item information available.</Text>}
        {(address || order.full_name || order.phone) && <View style={styles.orderAddressCard}>
          <Text style={styles.profileEyebrow}>DELIVERY DETAILS</Text><Text style={styles.cardTitle}>{order.full_name || order.customer_name || ''}</Text>
          {!!order.phone && <Text style={styles.muted}>{order.phone}</Text>}
          {!!address && <Text style={styles.muted}>{typeof address === 'string' ? address : [address.address, address.city, address.state, address.postal_code].filter(Boolean).join(', ')}</Text>}
        </View>}
      </>}
    </ScrollView>
  );
};

export const Profile = ({ onLogout, navigation, drawerNavigation }: any) => {
  const [user, setUser] = useState<any>(null);
  const [editingProfile, setEditingProfile] = useState(false);
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileForm, setProfileForm] = useState({ full_name: '', email: '', address: '', current_password: '', password: '' });
  const [deletePassword, setDeletePassword] = useState('');
  const [deletingAccount, setDeletingAccount] = useState(false);
  const openProfileEditor = () => {
    setProfileForm({ full_name: user?.full_name || '', email: user?.email || '', address: user?.address || '', current_password: '', password: '' });
    setEditingProfile(true);
  };
  const saveProfile = async () => {
    if (!profileForm.full_name.trim()) return toast('Enter your name');
    if (profileForm.password && !profileForm.current_password) return toast('Enter your current password');
    setProfileSaving(true);
    try {
      const response = await authApi.updateProfile(profileForm);
      setUser(response.data.user);
      setEditingProfile(false);
      toast('Profile updated');
    } catch (e: any) {
      toast(apiErrorMessage(e, 'Unable to update profile.'));
    } finally {
      setProfileSaving(false);
    }
  };
  const deleteAccount = () => {
    if (!deletePassword) return toast('Enter your current password to delete the account');
    Alert.alert('Delete account', 'This permanently deletes your account and associated personal data.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete permanently', style: 'destructive', onPress: async () => {
        setDeletingAccount(true);
        try {
          await authApi.deleteAccount(deletePassword);
          toast('Account deleted');
          onLogout();
        } catch (error: any) {
          toast(apiErrorMessage(error, 'Unable to delete your account.'));
        } finally {
          setDeletingAccount(false);
        }
      } },
    ]);
  };
  const [commission, setCommission] = useState<any>({});
  const [orders, setOrders] = useState<any[]>([]);
  const [history, setHistory] = useState<any[]>([]);
  const [favorites, setFavorites] = useState<any[]>([]);
  const [activeSection, setActiveSection] = useState('orders');
  const [error, setError] = useState('');
  const [withdrawalAmount, setWithdrawalAmount] = useState('');
  const [withdrawalMethod, setWithdrawalMethod] = useState<'bank_details' | 'upi_qr'>('bank_details');
  const [withdrawalDetails, setWithdrawalDetails] = useState({
    bank_name: '',
    account_number: '',
    ifsc_code: '',
    account_holder_name: '',
  });
  const [qrFileName, setQrFileName] = useState('');
  const [qrAsset, setQrAsset] = useState<{ uri: string; name: string; type: string } | null>(null);
  const [withdrawalOpen, setWithdrawalOpen] = useState(false);
  const [withdrawalLoading, setWithdrawalLoading] = useState(false);
  const loadProfile = (showError = true) => {
    setError('');
    return Promise.all([
      authApi.profile(),
      userApi.commissions(),
      orderApi.list(),
      userApi.history(),
      userApi.favorites(),
    ])
      .then(
        ([
          profileResponse,
          commissionResponse,
          ordersResponse,
          historyResponse,
          favoritesResponse,
        ]) => {
          setUser(profileResponse.data?.user || profileResponse.data);
          setCommission(commissionResponse.data || {});
          const orderList = ordersResponse.data?.orders || ordersResponse.data || [];
          setOrders(orderList);
          Promise.all(
            orderList.slice(0, 8).map(async (order: any) => {
              const detailResponse = await orderApi.get(order.id).catch(() => null);
              const detail = detailResponse?.data?.order || detailResponse?.data || null;
              const line = detail?.items?.[0] || detail?.order_items?.[0] || detail?.OrderItems?.[0] || order?.items?.[0] || order?.order_items?.[0] || order?.OrderItems?.[0] || {};
              const nestedProduct = line?.product || line?.Product || order?.product || order?.Product;
              const productId = order?.product_id || line?.product_id || nestedProduct?.id;
              const productResponse = !nestedProduct?.image && productId ? await shopApi.product(productId).catch(() => null) : null;
              const product = nestedProduct || productResponse?.data?.product || productResponse?.data || null;
              return { id: order.id, detail, product };
            }),
          ).then(details => {
            const detailsById = new Map(details.map(entry => [String(entry.id), entry]));
            setOrders((current: any[]) =>
              current.map(order => {
                const enriched = detailsById.get(String(order.id));
                return { ...order, _detail: enriched?.detail || order._detail, _product: enriched?.product || order._product };
              }),
            );
          });
          setHistory(
            historyResponse.data?.history || historyResponse.data || [],
          );
          setFavorites(
            favoritesResponse.data?.favorites || favoritesResponse.data || [],
          );
        },
      )
      .catch(() => {
        if (showError) setError('Unable to load your profile data.');
        else toast('Unable to refresh your profile.');
      });
  };
  useEffect(() => {
    loadProfile();
  }, []);
  const income =
    commission.income ||
    commission.earnings ||
    commission.commissions ||
    commission.items ||
    [];
  const withdrawals =
    commission.withdrawals || commission.withdrawal_history || [];
  const referralCode =
    commission.referral_code ||
    user?.referral_code ||
    user?.referralCode ||
    'REFERRAL';
  const balance =
    commission.balance ?? commission.wallet_balance ?? commission.total ?? 0;
  const requestWithdrawal = async () => {
    const amount = Number(withdrawalAmount);
    if (!amount || amount <= 0 || amount > Number(balance)) {
      toast('Enter a valid amount within your wallet balance');
      return;
    }

    const payload = new FormData();
    payload.append('amount', String(amount));
    payload.append('payment_method', withdrawalMethod === 'upi_qr' ? 'qr_code' : withdrawalMethod);

    if (withdrawalMethod === 'upi_qr') {
      if (!qrAsset) {
        toast('Upload a UPI QR image before submitting');
        return;
      }
      payload.append('qr_code_image', qrAsset as any);
    } else {
      if (Object.values(withdrawalDetails).some(value => !value.trim())) {
        toast('Enter all bank details');
        return;
      }
      Object.entries(withdrawalDetails).forEach(([key, value]) => payload.append(key, value));
    }

    setWithdrawalLoading(true);
    try {
      await userApi.createWithdrawal(payload);
      toast('Withdrawal request submitted');
      setWithdrawalAmount('');
      setWithdrawalDetails({
        bank_name: '',
        account_number: '',
        ifsc_code: '',
        account_holder_name: '',
      });
      setQrFileName('');
      setQrAsset(null);
      setWithdrawalMethod('bank_details');
      setWithdrawalOpen(false);
      await loadProfile();
    } catch (e: any) {
      toast(apiErrorMessage(e, 'Unable to submit withdrawal request.'));
    } finally {
      setWithdrawalLoading(false);
    }
  };
  const sectionItems =
    activeSection === 'orders'
      ? orders
      : activeSection === 'history'
        ? history
        : favorites;
  return (
    <View style={styles.mainTabScene}>
      <View style={styles.profileFixedHeader}>
        <Header onMenu={() => drawerNavigation.openDrawer()} />
      </View>
      <PullRefreshScrollView
      onRefresh={() => loadProfile(false)}
      style={styles.profileScroll}
      contentContainerStyle={styles.profileContent}
      showsVerticalScrollIndicator={false}
    >
      {error && (
        <View style={styles.emptyPanel}>
          <Text style={styles.empty}>{error}</Text>
          <Button title="Try again" onPress={loadProfile} />
        </View>
      )}
      <View style={styles.accountCard}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>
            {String(user?.full_name || 'Y')
              .charAt(0)
              .toUpperCase()}
          </Text>
        </View>
        <View style={styles.accountInfo}>
          <Text numberOfLines={1} style={styles.accountName}>
            {user?.full_name || 'Your devotional space'}{' '}
            <MaterialIcons name="verified" size={15} color={colors.gold} />
          </Text>
          <Text style={styles.accountPhone}>
            {user?.phone || 'Manage your account'}
          </Text>
        </View>
        <Pressable onPress={onLogout} accessibilityLabel="Log out">
          <MaterialIcons name="logout" size={20} color={colors.muted} />
        </Pressable>
      </View>
      <View style={[styles.membershipCard, styles.personalDetailsCard]}>
        <View style={styles.profileDetailsHeader}>
          <Text style={styles.membershipTitle}>Personal details</Text>
          <Pressable style={styles.profileEditAction} onPress={() => editingProfile ? setEditingProfile(false) : openProfileEditor()} accessibilityLabel={editingProfile ? 'Cancel editing profile' : 'Edit profile'}>
            <Text style={styles.profileEditText}>{editingProfile ? 'Cancel' : 'Edit profile'}</Text>
          </Pressable>
        </View>
        {editingProfile && <View style={{ marginTop: 12 }}>
          <Text style={styles.accountPhone}>Name</Text>
          <TextInput accessibilityLabel="Name" placeholder="Name" placeholderTextColor={colors.muted} value={profileForm.full_name} onChangeText={full_name => setProfileForm({ ...profileForm, full_name })} maxLength={150} style={styles.input} />
          <Text style={styles.accountPhone}>Email</Text>
          <TextInput accessibilityLabel="Email" placeholder="Email" placeholderTextColor={colors.muted} value={profileForm.email} onChangeText={email => setProfileForm({ ...profileForm, email })} keyboardType="email-address" autoCapitalize="none" maxLength={150} style={styles.input} />
          <Text style={styles.accountPhone}>Mobile number (cannot be changed)</Text>
          <Text style={[styles.input, { color: colors.muted }]}>{user?.phone || ''}</Text>
          <Text style={styles.accountPhone}>Address (optional)</Text>
          <TextInput accessibilityLabel="Address" placeholder="Address" placeholderTextColor={colors.muted} value={profileForm.address} onChangeText={address => setProfileForm({ ...profileForm, address })} maxLength={500} multiline style={styles.input} />
          <Text style={styles.accountPhone}>New password (optional)</Text>
          <TextInput accessibilityLabel="New password" placeholder="New password" placeholderTextColor={colors.muted} value={profileForm.password} onChangeText={password => setProfileForm({ ...profileForm, password })} secureTextEntry style={styles.input} />
          {!!profileForm.password && <><Text style={styles.accountPhone}>Current password</Text><TextInput accessibilityLabel="Current password" placeholder="Current password" placeholderTextColor={colors.muted} value={profileForm.current_password} onChangeText={current_password => setProfileForm({ ...profileForm, current_password })} secureTextEntry style={styles.input} /></>}
          <Button title={profileSaving ? 'Saving...' : 'Save changes'} onPress={saveProfile} disabled={profileSaving} />
          <Text style={styles.accountPhone}>Delete account</Text>
          <TextInput accessibilityLabel="Account deletion password" placeholder="Current password" placeholderTextColor={colors.muted} value={deletePassword} onChangeText={setDeletePassword} secureTextEntry style={styles.input} />
          <Button title={deletingAccount ? 'Deleting...' : 'Delete my account'} onPress={deleteAccount} disabled={deletingAccount} />
        </View>}
      </View>
      <View style={styles.membershipCard}>
        <View>
          <Text style={styles.profileEyebrow}>MEMBERSHIP TIER</Text>
          <Text style={styles.membershipTitle}>
            {user?.subscription?.plan_name || user?.membership || 'Free Member'}
          </Text>
          <Text style={styles.membershipNote}>
            {user?.subscription
              ? `Your subscription is active. Expires on ${formatUserDate(user.subscription.end_date, '—')}`
              : 'Unlock premium devotional content.'}
          </Text>
        </View>
        <Pressable onPress={() => navigation.navigate('Subscription')}>
          <Text style={styles.manageText}>Manage ›</Text>
        </Pressable>
      </View>
      <View style={styles.referralCard}>
        <View style={styles.referralHeader}>
          <MaterialIcons name="card-giftcard" size={17} color={colors.gold} />
          <Text style={styles.referralTitle}>Refer & Earn Dashboard</Text>
        </View>
        <View style={styles.referralTop}>
          <View style={styles.referralBox}>
            <Text style={styles.profileEyebrow}>REFERRAL WALLET BALANCE</Text>
            <Text style={styles.balanceText}>
              ₹{Number(balance).toFixed(2)}
            </Text>
            <Pressable accessibilityRole="button" accessibilityLabel="Withdraw Cash" onPress={() => setWithdrawalOpen(value => !value)} style={styles.withdrawButton}>
              <Text style={styles.withdrawText}>Withdraw Cash ↗</Text>
            </Pressable>
          </View>
          <View style={styles.referralBox}>
            <Text style={styles.profileEyebrow}>YOUR REFERRAL CODE</Text>
            <Text style={styles.codeText}>{referralCode}</Text>
            <Text style={styles.referralNote}>
              Share this code with friends and earn cash commission.
            </Text>
            <View style={styles.referralActions}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Copy referral code"
                onPress={() => {
                  Clipboard.setString(String(referralCode));
                  toast('Referral code copied');
                }}
                android_ripple={{color: 'rgba(255, 159, 10, 0.14)'}}
                style={({pressed}) => [
                  styles.referralActionButton,
                  styles.referralCopyButton,
                  pressed && styles.referralActionButtonPressed,
                ]}
              >
                <MaterialIcons name="content-copy" size={19} color={colors.gold} />
                <Text style={[styles.referralActionText, styles.referralCopyText]}>Copy</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Share referral code"
                onPress={() => Share.share({
                  message: `Join Dev Darshan Live with my referral code ${referralCode}: https://devdarshanlive.com/register?ref=${encodeURIComponent(String(referralCode))}`,
                }).catch(() => toast('Unable to open sharing'))}
                android_ripple={{color: 'rgba(24, 24, 27, 0.14)'}}
                style={({pressed}) => [
                  styles.referralActionButton,
                  styles.referralShareButton,
                  pressed && styles.referralActionButtonPressed,
                ]}
              >
                <MaterialIcons name="share" size={19} color={colors.bg} />
                <Text style={[styles.referralActionText, styles.referralShareText]}>Share</Text>
              </Pressable>
            </View>
          </View>
        </View>
        <View style={styles.referralHistory}>
          <View style={styles.historyColumn}>
            <Text style={styles.historyHeading}>INCOME HISTORY</Text>
            {income.length > 0 ? (
              income.slice(0, 4).map((item: any, index: number) => (
                <View key={String(item.id || index)} style={styles.historyItem}>
                  <Text style={styles.incomeAmount}>
                    +₹{item.amount || item.commission || '0.00'}
                  </Text>
                  <Text style={styles.historyDetail}>
                    Referred: {item.name || item.referred_user || 'Devotee'}
                  </Text>
                  <Text style={styles.historyDate}>
                    {formatUserDate(item.created_at, 'Recently received')}
                  </Text>
                </View>
              ))
            ) : (
              <Text style={styles.historyEmpty}>No income history yet.</Text>
            )}
          </View>
          <View style={styles.historyColumn}>
            <Text style={styles.historyHeading}>WITHDRAWAL HISTORY</Text>
            {withdrawals.length > 0 ? (
              withdrawals.slice(0, 4).map((item: any, index: number) => (
                <View key={String(item.id || index)} style={styles.historyItem}>
                  <Text style={styles.withdrawalAmount}>
                    ₹{item.amount || '0.00'}
                  </Text>
                  <Text style={styles.historyDetail}>
                    {item.status || 'Pending'} via {item.method || 'UPI'}
                  </Text>
                  <Text style={styles.historyDate}>
                    {formatUserDate(item.created_at, 'Recently requested')}
                  </Text>
                </View>
              ))
            ) : (
              <Text style={styles.historyEmpty}>No withdrawals yet.</Text>
            )}
          </View>
        </View>
        {withdrawalOpen && <View style={styles.withdrawalForm}>
          <TextInput placeholder="Amount" placeholderTextColor={colors.muted} value={withdrawalAmount} onChangeText={setWithdrawalAmount} keyboardType="decimal-pad" style={styles.input} />

          <Text style={styles.fieldLabel}>PAYOUT METHOD</Text>
          <View style={styles.paymentMethodRow}>
            <Pressable
              onPress={() => setWithdrawalMethod('upi_qr')}
              style={[
                styles.paymentMethodButton,
                withdrawalMethod === 'upi_qr' && styles.paymentMethodButtonActive,
              ]}
            >
              <MaterialIcons name="qr-code-2" size={15} color={colors.text} />
              <Text style={styles.paymentMethodText}>UPI QR Code</Text>
            </Pressable>
            <Pressable
              onPress={() => setWithdrawalMethod('bank_details')}
              style={[
                styles.paymentMethodButton,
                withdrawalMethod === 'bank_details' && styles.paymentMethodButtonActive,
              ]}
            >
              <MaterialIcons name="account-balance" size={15} color={colors.text} />
              <Text style={styles.paymentMethodText}>Bank Details</Text>
            </Pressable>
          </View>

          {withdrawalMethod === 'upi_qr' ? (
            <>
              <Text style={styles.fieldLabel}>UPLOAD UPI QR IMAGE</Text>
              <Pressable
                onPress={async () => {
                  try {
                    if (Platform.OS === 'android' && Number(Platform.Version) <= 32) {
                      const permission = await PermissionsAndroid.request(
                        PermissionsAndroid.PERMISSIONS.READ_EXTERNAL_STORAGE,
                        {
                          title: 'Photo access required',
                          message: 'Allow Dev Darshan Live to select your UPI QR image.',
                          buttonPositive: 'Allow',
                          buttonNegative: 'Cancel',
                        },
                      );
                      if (permission !== PermissionsAndroid.RESULTS.GRANTED) {
                        toast('Photo access is required to upload your QR code.');
                        return;
                      }
                    }
                    const picked = await launchImageLibrary({ mediaType: 'photo', selectionLimit: 1, includeExtra: true });
                    if (picked.didCancel) return;
                    const asset = picked.assets?.[0];
                    if (picked.errorCode || !asset?.uri) {
                      toast(picked.errorMessage || 'Unable to choose a QR image');
                      return;
                    }
                    const rawName = asset.fileName || `upi-qr-${Date.now()}.jpg`;
                    const type = asset.type === 'image/jpg' ? 'image/jpeg' : asset.type || 'image/jpeg';
                    const name = /\.(jpe?g|png|webp|gif)$/i.test(rawName) ? rawName : `${rawName}.jpg`;
                    if (!/^image\/(jpeg|png|webp|gif)$/i.test(type) || Number(asset.fileSize || 0) > 5 * 1024 * 1024) {
                      toast('Choose a JPG, PNG, WebP or GIF image under 5 MB');
                      return;
                    }
                    setQrAsset({ uri: asset.uri, name, type });
                    setQrFileName(name);
                    toast('QR image selected');
                  } catch (pickerError: any) {
                    toast(pickerError?.message || 'Unable to open your photo library.');
                  }
                }}
                style={[styles.uploadBox, !qrFileName && styles.uploadBoxEmpty]}
              >
                <Text style={styles.uploadButtonText}>Choose file</Text>
                <Text style={styles.uploadFileName}>{qrFileName || 'No file chosen'}</Text>
              </Pressable>
              <Text style={styles.helperText}>
                Please upload a clear screenshot of your GPay, PhonePe, or Paytm QR code.
              </Text>
            </>
          ) : (
            Object.keys(withdrawalDetails).map(key => (
              <TextInput
                key={key}
                placeholder={key.replace(/_/g, ' ')}
                placeholderTextColor={colors.muted}
                value={withdrawalDetails[key as keyof typeof withdrawalDetails]}
                onChangeText={value => setWithdrawalDetails(current => ({ ...current, [key]: value }))}
                style={styles.input}
              />
            ))
          )}
          <Button title="Submit withdrawal" loading={withdrawalLoading} onPress={requestWithdrawal} />
        </View>}
      </View>
      <View style={styles.profileTabs}>
        {[
          ['favorites', '♡ My Favorites', favorites.length],
          ['history', '◷ Watch History', history.length],
          ['orders', '▣ My Orders', orders.length],
        ].map(([key, label, count]: any) => (
          <Pressable
            key={key}
            onPress={() => setActiveSection(key)}
            style={[
              styles.profileTab,
              activeSection === key && styles.profileTabActive,
            ]}
          >
            <Text
              style={[
                styles.profileTabText,
                activeSection === key && styles.profileTabTextActive,
              ]}
            >
              {label} ({count})
            </Text>
          </Pressable>
        ))}
      </View>
      <View style={styles.profileList}>
        {sectionItems.length > 0 ? (
          sectionItems.slice(0, 8).map((item: any, index: number) => {
            const video = item?.video || item?.Video || item?.video_details || {};
            const orderLine =
              item?._detail?.items?.[0] ||
              item?._detail?.order_items?.[0] ||
              item?._detail?.OrderItems?.[0] ||
              item?.items?.[0] ||
              item?.order_items?.[0] ||
              item?.OrderItems?.[0] ||
              item?.OrderItem?.[0] ||
              {};
            const product =
              item?._product ||
              item?.product ||
              item?.Product ||
              orderLine?.product ||
              orderLine?.Product ||
              {};
            const imageUri =
              video?.thumbnail ||
              video?.thumbnail_url ||
              video?.thumbnailUrl ||
              item?.video_thumbnail ||
              item?.thumbnail_url ||
              item?.thumbnail ||
              product?.image ||
              product?.image_url ||
              product?.imageUrl ||
              orderLine?.image ||
              item?.image_url ||
              item?.image ||
              item?.cover ||
              '';
            const mediaTitle =
              item?.title ||
              video?.title ||
              product?.name ||
              product?.title ||
              orderLine?.name ||
              item?.name ||
              'Devotional content';
            const metaText = formatUserDate(
              activeSection === 'orders'
                ? item?.created_at || item?.date
                : item?.created_at || item?.watched_at || item?.date,
              activeSection === 'orders' ? 'Recently ordered' : 'Recently updated',
            );
            const amountText =
              activeSection === 'orders'
                ? `₹${orderAmount(item).toFixed(2)}`
                : '';
            const badgeText =
              activeSection === 'orders'
                ? (item?.payment_status || item?.status || 'pending').toUpperCase()
                : '';
            const badgeTone = badgeText === 'PAID' || badgeText === 'SUCCESS'
              ? styles.orderStatusPaid
              : badgeText === 'FAILED' || badgeText === 'CANCELLED'
                ? styles.orderStatusFailed
                : badgeText === 'REFUNDED' || badgeText === 'PARTIALLY_REFUNDED'
                  ? styles.orderStatusRefunded
                  : styles.orderStatusPending;
            const videoId =
              item?.video_id || item?.videoId || video?.id || video?.video_id;
            const productId =
              item?.product_id ||
              item?.productId ||
              product?.id ||
              product?.product_id ||
              orderLine?.product_id;
            const openItem = () => {
              if (activeSection === 'orders') {
                if (item?.id) navigation.navigate('Order', { id: item.id, productId });
                else toast('Order details are unavailable.');
                return;
              }
              if (videoId) openVideoWithAd(navigation, videoId);
              else toast('Video details are unavailable.');
            };

            return (
              <Pressable
                key={String(item.id || index)}
                accessibilityRole="button"
                accessibilityLabel={`Open ${mediaTitle}`}
                onPress={openItem}
                style={({ pressed }) => [styles.mediaCard, pressed && styles.mediaCardPressed]}
              >
                <View style={styles.thumbWrap}>
                  {imageUri ? (
                    <ServerImage image={imageUri} title={mediaTitle} style={styles.thumbImage} />
                  ) : (
                    <View style={styles.thumbFallback}>
                      <MaterialIcons name="play-arrow" size={18} color={colors.gold} />
                    </View>
                  )}
                </View>
                <View style={styles.mediaBody}>
                  <Text numberOfLines={2} style={styles.mediaTitle}>{mediaTitle}</Text>
                  <Text style={styles.mediaMetaText}>{metaText}</Text>
                </View>
                {activeSection === 'orders' && (
                  <View style={styles.orderMeta}>
                    <Text style={[styles.orderStatusBadge, badgeTone]}>{badgeText}</Text>
                    <Text style={styles.orderAmount}>{amountText}</Text>
                  </View>
                )}
                <MaterialIcons name="chevron-right" size={20} color={colors.muted} />
              </Pressable>
            );
          })
        ) : (
          <View style={styles.emptyPanel}>
            <Text style={styles.empty}>No {activeSection} yet.</Text>
          </View>
        )}
      </View>
      </PullRefreshScrollView>
    </View>
  );
};
const Register = ({ onLogin, goBack }: any) => {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [referralCode, setReferralCode] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [passwordVisible, setPasswordVisible] = useState(false);
  const [confirmVisible, setConfirmVisible] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const register = async () => {
    setError('');
    setMessage('');
    if (!name.trim() || !email.trim() || !phone.trim() || !password || !confirm) {
      setError('Full name, email, phone, password, and confirmation are required.');
      return;
    }
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) {
      setError('Enter a valid email address.');
      return;
    }
    if (!/^\d{10}$/.test(phone.replace(/\D/g, ''))) {
      setError('Enter a valid 10-digit mobile number.');
      return;
    }
    if (password.length < 8) {
      setError('Password must be at least 8 characters.');
      return;
    }
    if (password !== confirm) {
      setError('Passwords do not match.');
      return;
    }
    setLoading(true);
    try {
      const r = await authApi.register({
        full_name: name.trim(),
        email: email.trim().toLowerCase(),
        phone: phone.replace(/\D/g, ''),
        password,
        confirm_password: confirm,
        referral_code: referralCode.trim(),
      });
      await Keychain.setGenericPassword('session', r.data.token);
      setMessage('Account created successfully. Signing you in...');
      toast('Account created');
      onLogin();
    } catch (e: any) {
      const registrationError = apiErrorMessage(e, 'Registration failed.');
      setError(registrationError);
      toast(registrationError);
    } finally {
      setLoading(false);
    }
  };
  return (
    <ScrollView style={styles.screen}>
      <AuthBrand />
      <Text style={styles.hero}>Create account</Text>
      {[
        ['Full name', name, setName],
        ['Phone', phone, setPhone],
      ].map(([p, v, s]: any) => (
        <TextInput
          key={p}
          placeholder={p}
          placeholderTextColor={colors.muted}
          value={v}
          onChangeText={s}
          style={styles.input}
          autoComplete={p === 'Full name' ? 'name' : 'tel'}
          textContentType={p === 'Full name' ? 'name' : 'telephoneNumber'}
          importantForAutofill="yes"
        />
      ))}
      <TextInput placeholder="Email address" placeholderTextColor={colors.muted} value={email} onChangeText={setEmail} style={styles.input} keyboardType="email-address" autoCapitalize="none" autoComplete="email" />
      <TextInput placeholder="Referral code or referrer mobile (optional)" placeholderTextColor={colors.muted} value={referralCode} onChangeText={setReferralCode} style={styles.input} autoCapitalize="none" />
      <PasswordField
        placeholder="Password"
        value={password}
        onChangeText={setPassword}
        visible={passwordVisible}
        onToggle={() => setPasswordVisible(value => !value)}
        autoComplete="new-password"
        textContentType="newPassword"
      />
      <PasswordField
        placeholder="Confirm password"
        value={confirm}
        onChangeText={setConfirm}
        visible={confirmVisible}
        onToggle={() => setConfirmVisible(value => !value)}
        autoComplete="new-password"
        textContentType="newPassword"
      />
      <Button title="Register" loading={loading} onPress={register} />
      <Button title="Back to login" secondary onPress={goBack} />
      {message && <Text style={styles.successMessage}>{message}</Text>}
      {error && <Text style={styles.error}>{error}</Text>}
    </ScrollView>
  );
};
const Forgot = ({ goBack }: any) => {
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [passwordVisible, setPasswordVisible] = useState(false);
  const [confirmVisible, setConfirmVisible] = useState(false);
  const [sent, setSent] = useState(false);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const requestCode = async () => {
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) {
      setMessage('Enter your registered email address.');
      return;
    }
    setLoading(true);
    try {
      const response = await authApi.forgotPassword(email);
      setMessage(response.data?.message || 'If the email is registered, a reset code has been sent.');
      setSent(true);
    } catch (e: any) {
      setMessage(apiErrorMessage(e, 'Unable to send reset code.'));
    } finally {
      setLoading(false);
    }
  };
  const resetPassword = async () => {
    if (!/^\d{6}$/.test(code) || password.length < 8 || password !== confirm) {
      setMessage('Enter the six-digit email code and matching passwords of at least 8 characters.');
      return;
    }
    setLoading(true);
    try {
      const response = await authApi.resetPassword({ email: email.trim().toLowerCase(), code, password, confirm_password: confirm });
      setMessage(response.data?.message || 'Password changed successfully. Please sign in.');
      setSent(false);
    } catch (e: any) {
      setMessage(apiErrorMessage(e, 'Unable to reset password.'));
    } finally {
      setLoading(false);
    }
  };
  return (
    <ScrollView style={styles.screen}>
      <AuthBrand />
      <Text style={styles.hero}>Reset password</Text>
      <TextInput
        placeholder="Registered email address"
        placeholderTextColor={colors.muted}
        value={email}
        onChangeText={setEmail}
        style={styles.input}
        keyboardType="email-address"
        autoCapitalize="none"
        autoComplete="email"
        textContentType="emailAddress"
        importantForAutofill="yes"
      />
      {!sent ? <Button title="Send reset code" loading={loading} onPress={requestCode} /> : <>
        <TextInput placeholder="6-digit reset code" placeholderTextColor={colors.muted} value={code} onChangeText={setCode} style={styles.input} keyboardType="number-pad" />
        <PasswordField placeholder="New password" value={password} onChangeText={setPassword} visible={passwordVisible} onToggle={() => setPasswordVisible(value => !value)} autoComplete="new-password" textContentType="newPassword" />
        <PasswordField placeholder="Confirm password" value={confirm} onChangeText={setConfirm} visible={confirmVisible} onToggle={() => setConfirmVisible(value => !value)} autoComplete="new-password" textContentType="newPassword" />
        <Button title="Reset password" loading={loading} onPress={resetPassword} />
      </>}
      <Text style={styles.subtitle}>{message}</Text>
      <Button title="Back to login" secondary onPress={goBack} />
    </ScrollView>
  );
};
const Login = ({ onLogin }: any) => {
  const [mode, setMode] = useState('login');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [passwordVisible, setPasswordVisible] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);
  if (mode === 'register')
    return <Register onLogin={onLogin} goBack={() => setMode('login')} />;
  if (mode === 'forgot') return <Forgot goBack={() => setMode('login')} />;
  const login = async () => {
    setError('');
    setMessage('');
    if (!identifier.trim() || !password) {
      setError('Email or mobile number and password are required.');
      return;
    }
    if (identifier.includes('@') ? !/^\S+@\S+\.\S+$/.test(identifier.trim()) : !/^\d{10}$/.test(identifier.replace(/\D/g, ''))) {
      setError('Enter a valid email address or 10-digit mobile number.');
      return;
    }
    setLoading(true);
    try {
      const r = await authApi.login(identifier, password);
      await Keychain.setGenericPassword('session', r.data.token);
      setMessage('Login successful. Loading your account...');
      toast('Login successful');
      onLogin();
    } catch (e: any) {
      const apiMessage = apiErrorMessage(e, 'Unable to sign in.');
      setError(apiMessage);
      toast(apiMessage);
    } finally {
      setLoading(false);
    }
  };
  return (
    <View style={styles.screen}>
      <AuthBrand />
      <Text style={styles.hero}>Welcome back</Text>
      <TextInput
        placeholder="Email address or mobile number"
        placeholderTextColor={colors.muted}
        value={identifier}
        onChangeText={setIdentifier}
        style={styles.input}
        autoCapitalize="none"
        autoComplete="username"
        importantForAutofill="yes"
      />
      <PasswordField
        placeholder="Password"
        value={password}
        onChangeText={setPassword}
        visible={passwordVisible}
        onToggle={() => setPasswordVisible(value => !value)}
        autoComplete="password"
        textContentType="password"
      />
      <Button title="Login" loading={loading} onPress={login} />
      <Button
        title="Create account"
        secondary
        onPress={() => setMode('register')}
      />
      <Pressable onPress={() => setMode('forgot')}>
        <Text style={styles.link}>Forgot password?</Text>
      </Pressable>
      {message && <Text style={styles.successMessage}>{message}</Text>}
      {error && <Text style={styles.error}>{error}</Text>}
    </View>
  );
};
const LiveTabIndicator = () => {
  const progress = useRef(new Animated.Value(0)).current;
  const [reduceMotion, setReduceMotion] = useState(true);

  useEffect(() => {
    let mounted = true;
    AccessibilityInfo.isReduceMotionEnabled().then(enabled => {
      if (mounted) setReduceMotion(enabled);
    }).catch(() => {
      if (mounted) setReduceMotion(false);
    });
    const subscription = AccessibilityInfo.addEventListener(
      'reduceMotionChanged',
      setReduceMotion,
    );
    return () => {
      mounted = false;
      subscription.remove();
    };
  }, []);

  useEffect(() => {
    if (reduceMotion) {
      progress.setValue(0);
      return;
    }
    const animation = Animated.loop(
      Animated.timing(progress, {
        toValue: 1,
        duration: 1000,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    );
    animation.start();
    return () => animation.stop();
  }, [progress, reduceMotion]);

  const pulseStyle = {
    opacity: reduceMotion
      ? 0
      : progress.interpolate({ inputRange: [0, 1], outputRange: [0.75, 0] }),
    transform: [{
      scale: reduceMotion
        ? 1
        : progress.interpolate({ inputRange: [0, 1], outputRange: [1, 2] }),
    }],
  };
  return (
    <View pointerEvents="none" style={styles.liveTabIndicator}>
      <Animated.View style={[styles.liveTabPulse, pulseStyle]} />
      <View style={styles.liveTabDot} />
    </View>
  );
};

function Main({ onLogout, navigation }: any) {
  const insets = useSafeAreaInsets();
  const [activeTab, setActiveTab] = useState('Home');
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const tabIcons: any = {
    Home: 'home',
    Live: 'live-tv',
    Products: 'shopping-bag',
    Subscription: 'workspace-premium',
    Profile: 'person',
  };
  const renderScreen = () => {
    switch (activeTab) {
      case 'Live':
        return <LiveScreen navigation={navigation} />;
      case 'Products':
        return <Products navigation={navigation} />;
      case 'Subscription':
        return <Subscription />;
      case 'Profile':
        return (
          <Profile
            onLogout={onLogout}
            navigation={navigation}
            drawerNavigation={{ openDrawer: () => setProfileMenuOpen(true) }}
          />
        );
      default:
        return <Home navigation={navigation} />;
    }
  };
  return (
    <View style={styles.mainTabs}>
      <View style={styles.mainTabScene}>
        {renderScreen()}
      </View>
      <View
        style={[
          styles.mainTabBar,
          {
            minHeight: 64 + insets.bottom,
            paddingBottom: Math.max(insets.bottom, 6),
          },
        ]}
      >
        {Object.keys(tabIcons).map(tab => {
          const active = activeTab === tab;
          const color = active ? colors.gold : colors.muted;
          return (
            <Pressable
              key={tab}
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
              onPress={() => setActiveTab(tab)}
              style={styles.mainTabButton}
            >
              <View style={styles.mainTabIconWrap}>
                <MaterialIcons name={tabIcons[tab]} size={28} color={color} />
                {tab === 'Live' && <LiveTabIndicator />}
              </View>
              <Text
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.78}
                style={[styles.mainTabLabel, { color }]}
              >
                {tab}
              </Text>
            </Pressable>
          );
        })}
      </View>
      <Modal
        transparent
        animationType="slide"
        visible={profileMenuOpen}
        onRequestClose={() => setProfileMenuOpen(false)}
      >
        <View style={styles.profileMenuOverlay}>
          <View style={styles.profileMenuPanel}>
            <ProfileDrawerContent
              navigation={{ closeDrawer: () => setProfileMenuOpen(false) }}
              stackNavigation={navigation}
              onLogout={onLogout}
            />
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close profile menu"
            onPress={() => setProfileMenuOpen(false)}
            style={styles.profileMenuBackdrop}
          />
        </View>
      </Modal>
    </View>
  );
}
function MainWithAuth({ setAuthenticated, navigation }: any) {
  return (
    <Main
      navigation={navigation}
      onLogout={async () => {
        try {
          await authApi.logout();
        } catch { }
        await Keychain.resetGenericPassword();
        toast('Logged out');
        setAuthenticated(false);
      }}
    />
  );
}
function LaunchScreen() {
  const pulse = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    let animation: Animated.CompositeAnimation | undefined;
    AccessibilityInfo.isReduceMotionEnabled().then(reduceMotion => {
      if (reduceMotion) return;
      animation = Animated.loop(
        Animated.sequence([
          Animated.timing(pulse, {
            toValue: 1,
            duration: 900,
            easing: Easing.inOut(Easing.ease),
            useNativeDriver: true,
          }),
          Animated.timing(pulse, {
            toValue: 0,
            duration: 900,
            easing: Easing.inOut(Easing.ease),
            useNativeDriver: true,
          }),
        ]),
      );
      animation.start();
    });
    return () => animation?.stop();
  }, [pulse]);

  const ringStyle = {
    opacity: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.65, 0] }),
    transform: [{ scale: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.85, 1.3] }) }],
  };
  const symbolStyle = {
    transform: [{ scale: pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 1.06] }) }],
  };

  return (
    <View style={styles.launchScreen} accessibilityLabel="Dev Darshan Live is loading">
      <View style={styles.launchMarkWrap}>
        <Animated.View style={[styles.launchPulseRing, ringStyle]} />
        <Animated.View style={[styles.launchMark, symbolStyle]}>
          <Text style={styles.launchSymbol}>ॐ</Text>
        </Animated.View>
      </View>
      <Text style={styles.launchTitle}>Dev Darshan Live</Text>
      <Text style={styles.launchMessage}>Preparing your darshan</Text>
      <View style={styles.launchDots}>
        {[0, 1, 2].map(index => (
          <Animated.View
            key={index}
            style={[
              styles.launchDot,
              {
                opacity: pulse.interpolate({
                  inputRange: [0, 0.5, 1],
                  outputRange: index === 1 ? [0.3, 1, 0.3] : index === 2 ? [0.3, 0.3, 1] : [1, 0.3, 0.3],
                }),
              },
            ]}
          />
        ))}
      </View>
    </View>
  );
}
function AppContent() {
  const [ready, setReady] = useState(false);
  const [authenticated, setAuthenticated] = useState(false);
  useEffect(() => {
    let mounted = true;
    Keychain.getGenericPassword()
      .then(credentials => { if (mounted) setAuthenticated(!!credentials); })
      .catch(() => setAuthenticated(false))
      .finally(() => { if (mounted) setReady(true); });
    return () => { mounted = false; };
  }, []);
  useEffect(() => {
    if (!ready) return;
    // Let navigation draw before initializing the advertising SDK.
    const task = setTimeout(() => {
      initializeAds().catch(() => { });
    }, 1000);
    return () => clearTimeout(task);
  }, [ready]);
  useEffect(
    () => setUnauthorizedHandler(() => {
      setAuthenticated(false);
      toast('Your session expired. Please sign in again.');
    }),
    [],
  );
  if (!ready)
    return <LaunchScreen />;
  return (
    <NavigationContainer linking={linking}>
      <Stack.Navigator screenOptions={{ headerShown: false }}>
        {authenticated ? (
          <>
            <Stack.Screen name="Main">
              {({ navigation }: any) => (
                <MainWithAuth
                  navigation={navigation}
                  setAuthenticated={setAuthenticated}
                />
              )}
            </Stack.Screen>
            <Stack.Screen name="Product" component={Product} />
            <Stack.Screen name="Cart" component={Cart} />
            <Stack.Screen name="Order" component={OrderDetails} />
            <Stack.Screen name="Video" component={VideoDetails} />
            <Stack.Screen name="Checkout" component={RazorpayCheckoutScreen} />
            <Stack.Screen name="Notifications" component={Notifications} />
            <Stack.Screen name="Subscription" component={Subscription} />
            <Stack.Screen name="Contact" component={Contact} />
            <Stack.Screen
              name="Privacy"
              component={PrivacyScreen}
            />
            <Stack.Screen
              name="Terms"
              component={TermsScreen}
            />
            <Stack.Screen
              name="Shipping"
              component={ShippingScreen}
            />
            <Stack.Screen
              name="Refund"
              component={RefundScreen}
            />
          </>
        ) : (
          <Stack.Screen name="Auth">
            {() => <Login onLogin={() => setAuthenticated(true)} />}
          </Stack.Screen>
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
}

function App() {
  return (
    <GestureHandlerRootView style={styles.container}>
      <SafeAreaProvider>
        <StatusBar barStyle="light-content" />
        <AppContent />
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  pullRefreshContainer: { flex: 1, backgroundColor: colors.bg, overflow: 'hidden' },
  pullRefreshIndicator: { position: 'absolute', top: 60, alignSelf: 'center', zIndex: 100, elevation: 12 },
  pullRefreshBubble: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.card, borderColor: colors.border, borderWidth: 1, alignItems: 'center', justifyContent: 'center', elevation: 5 },
  container: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  launchScreen: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.bg,
    paddingHorizontal: 24,
  },
  launchMarkWrap: {
    width: 112,
    height: 112,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 22,
  },
  launchPulseRing: {
    position: 'absolute',
    width: 104,
    height: 104,
    borderRadius: 52,
    borderWidth: 2,
    borderColor: colors.gold,
  },
  launchMark: {
    width: 82,
    height: 82,
    borderRadius: 41,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.gold,
    shadowColor: colors.gold,
    shadowOpacity: 0.35,
    shadowRadius: 16,
    elevation: 8,
  },
  launchSymbol: { color: '#18181B', fontSize: 46, fontWeight: '800' },
  launchTitle: { color: colors.gold, fontSize: 28, fontWeight: '900', textAlign: 'center' },
  launchMessage: { color: colors.muted, fontSize: 15, marginTop: 8, textAlign: 'center' },
  launchDots: { flexDirection: 'row', gap: 8, marginTop: 22 },
  launchDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: colors.gold },
  mainTabs: { flex: 1, backgroundColor: colors.bg },
  profileMenuOverlay: { flex: 1, flexDirection: 'row', backgroundColor: 'rgba(0, 0, 0, 0.65)' },
  profileMenuPanel: { width: '78%', maxWidth: 320, backgroundColor: colors.card },
  profileMenuBackdrop: { flex: 1 },
  mainTabScene: { flex: 1, backgroundColor: colors.bg },
  profileFixedHeader: {
    paddingHorizontal: 20,
    backgroundColor: colors.bg,
    zIndex: 20,
    elevation: 8,
  },
  subscriptionFixedHeader: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    paddingHorizontal: 20,
    backgroundColor: colors.bg,
    zIndex: 30,
    elevation: 12,
  },
  profileScroll: {
    flex: 1,
    backgroundColor: colors.bg,
    paddingHorizontal: 20,
    overflow: 'hidden',
  },
  mainTabBar: {
    minHeight: 64,
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: colors.card,
    borderTopColor: colors.border,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  mainTabButton: {
    flex: 1,
    minHeight: 58,
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 7,
    paddingBottom: 5,
    paddingHorizontal: 4,
  },
  mainTabIconWrap: { position: 'relative' },
  liveTabIndicator: { position: 'absolute', top: -3, right: -7, width: 8, height: 8 },
  liveTabPulse: { position: 'absolute', top: 0, left: 0, width: 8, height: 8, borderRadius: 4, backgroundColor: colors.live },
  liveTabDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.live },
  mainTabLabel: { width: '100%', fontSize: 12, marginTop: 3, textAlign: 'center' },
  policyContent: { paddingBottom: 36 }, policyHero: { color: colors.text, fontSize: 28, fontWeight: '900', textAlign: 'center', marginTop: 28 }, policyDate: { color: colors.gold, fontSize: 12, fontWeight: '800', textAlign: 'center', marginTop: 7 }, policyIntro: { color: colors.muted, fontSize: 14, lineHeight: 22, marginTop: 24 }, policySection: { borderTopColor: colors.border, borderTopWidth: 1, paddingTop: 16, marginTop: 18 }, policyHeading: { color: colors.gold, fontSize: 16, fontWeight: '900', marginBottom: 8 }, policyText: { color: colors.muted, fontSize: 14, lineHeight: 22 }, policyContact: { backgroundColor: colors.card, borderColor: colors.border, borderWidth: 1, borderRadius: 14, padding: 16, marginTop: 24 },
  adBanner: { alignItems: 'center', minHeight: 52, marginVertical: 8, overflow: 'hidden' },
  videoContent: { paddingBottom: 32 },
  pictureInPictureScreen: { backgroundColor: '#000' },
  pictureInPictureContent: { flexGrow: 1, backgroundColor: '#000' },
  pictureInPictureFrame: {
    flex: 1,
    minHeight: 200,
    backgroundColor: '#000',
  },
  productDetailContent: { paddingBottom: 32 },
  productDetailImage: { width: '100%', height: 240, borderRadius: 16, marginTop: 12, backgroundColor: colors.card },
  playerFrame: {
    height: 220,
    borderRadius: 16,
    overflow: 'hidden',
    backgroundColor: colors.card,
    position: 'relative',
    marginTop: 8,
  },
  playerImage: { width: '100%', height: '100%', resizeMode: 'cover' },
  playerFullscreenButton: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    width: 52,
    height: 52,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.gold,
    zIndex: 10,
    elevation: 10,
  },
  fullscreenPlayer: { flex: 1, backgroundColor: '#000' },
  fullscreenWebView: { flex: 1, backgroundColor: '#000' },
  fullscreenCloseButton: {
    position: 'absolute',
    top: 20,
    right: 20,
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 24,
    backgroundColor: 'rgba(0,0,0,0.75)',
  },
  playerShade: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(0,0,0,0.35)',
  },
  playCircle: {
    position: 'absolute',
    top: '50%',
    left: '50%',
    marginLeft: -32,
    marginTop: -32,
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: 'rgba(0,0,0,0.68)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  playerLive: {
    position: 'absolute',
    top: 12,
    left: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#DC2626',
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 5,
  },
  playerLiveText: { color: colors.text, fontSize: 10, fontWeight: '900' },
  videoTitleRow: { flexDirection: 'row', alignItems: 'center', marginTop: 16 },
  videoTitle: { flex: 1, color: colors.text, fontSize: 19, fontWeight: '900' },
  favoriteButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.card,
    borderColor: colors.border,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 12,
  },
  videoMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 10,
  },
  metaText: { color: colors.muted, fontSize: 11 },
  metaDot: { color: colors.border },
  liveMeta: {
    color: '#EF4444',
    backgroundColor: '#2A1111',
    borderColor: '#5B1A1A',
    borderWidth: 1,
    borderRadius: 5,
    paddingHorizontal: 7,
    paddingVertical: 3,
    fontSize: 10,
    fontWeight: '900',
  },
  detailsCard: {
    backgroundColor: colors.card,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: 16,
    padding: 16,
    marginTop: 26,
  },
  detailsHeading: {
    color: colors.muted,
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 1,
    marginBottom: 10,
  },
  detailsText: { color: colors.text, fontSize: 14, lineHeight: 22 },
  relatedHeading: {
    color: colors.text,
    fontSize: 17,
    fontWeight: '900',
    marginTop: 28,
    marginBottom: 14,
  },
  relatedGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  relatedCard: {
    width: '48%',
    backgroundColor: colors.card,
    borderRadius: 12,
    overflow: 'hidden',
    marginBottom: 12,
    paddingBottom: 9,
  },
  relatedImage: { width: '100%', height: 105, backgroundColor: colors.raised },
  relatedEmpty: { color: colors.muted, textAlign: 'center', marginTop: 25 },
  planList: { marginTop: 20 },
  planCard: {
    backgroundColor: colors.card,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: 14,
    padding: 14,
    marginBottom: 12,
  },
  activePlanCard: { borderColor: colors.gold, borderWidth: 2 },
  planTitleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  activePlanPill: { flexDirection: 'row', alignItems: 'center', gap: 5, borderRadius: 999, borderWidth: 1, borderColor: colors.success, backgroundColor: '#0E2E1A', paddingHorizontal: 9, paddingVertical: 5 },
  activePlanPillText: { color: '#86EFAC', fontSize: 11, fontWeight: '900' },
  planName: { color: colors.text, fontSize: 16, fontWeight: '900' },
  planPrice: {
    color: colors.gold,
    fontSize: 22,
    fontWeight: '900',
    marginTop: 7,
  },
  planDescription: {
    color: colors.muted,
    fontSize: 12,
    lineHeight: 18,
    marginTop: 7,
  },
  checkoutOptions: { gap: 10, marginVertical: 16 },
  productSubscriptionSection: { marginTop: 24, gap: 12 },
  sectionTitle: { color: colors.text, fontSize: 18, fontWeight: '900' },
  recurringStatusPill: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 6,
    marginTop: 10,
  },
  recurringStatusCancelled: { backgroundColor: '#3F1115', borderColor: '#EF4444' },
  recurringStatusActive: { backgroundColor: '#0E2E1A', borderColor: colors.success },
  recurringStatusPending: { backgroundColor: '#35270D', borderColor: colors.gold },
  recurringStatusText: { fontSize: 12, fontWeight: '900' },
  recurringStatusTextCancelled: { color: '#FCA5A5' },
  recurringStatusTextActive: { color: '#86EFAC' },
  recurringStatusTextPending: { color: '#FCD34D' },
  checkoutOption: { minHeight: 72, borderWidth: 1, borderColor: colors.border, borderRadius: 14, padding: 14, backgroundColor: colors.card },
  checkoutOptionSelected: { borderColor: colors.gold, backgroundColor: '#2A2114' },
  checkoutOptionHeader: { flexDirection: 'row', justifyContent: 'space-between', gap: 12 },
  checkoutOptionTitle: { color: colors.text, fontSize: 15, fontWeight: '800', flex: 1 },
  checkoutOptionPrice: { color: colors.gold, fontSize: 15, fontWeight: '900' },
  checkoutOptionDescription: { color: colors.muted, fontSize: 13, lineHeight: 19, marginTop: 5 },
  recurringNotice: { borderWidth: 1, borderColor: '#92400E', borderRadius: 14, padding: 14, marginBottom: 16, backgroundColor: '#241A10' },
  recurringNoticeTitle: { color: colors.gold, fontSize: 15, fontWeight: '900' },
  recurringNoticeText: { color: colors.text, fontSize: 13, lineHeight: 20, marginTop: 7 },
  consentRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, minHeight: 48, marginTop: 12, paddingVertical: 4 },
  consentText: { color: colors.text, fontSize: 13, lineHeight: 20, flex: 1 },
  cartItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.card,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: 14,
    padding: 10,
    marginBottom: 10,
  },
  cartImage: {
    width: 76,
    height: 76,
    borderRadius: 10,
    backgroundColor: '#F5F5F5',
  },
  cartItemInfo: { flex: 1, marginLeft: 11 },
  quantityRow: { flexDirection: 'row', alignItems: 'center', marginTop: 9 },
  quantityButton: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: colors.raised,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quantityButtonText: { color: colors.text, fontSize: 18, lineHeight: 20 },
  quantityText: {
    color: colors.text,
    fontSize: 13,
    fontWeight: '800',
    minWidth: 28,
    textAlign: 'center',
  },
  cartItemRight: {
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    alignSelf: 'stretch',
  },
  cartItemTotal: { color: colors.gold, fontSize: 14, fontWeight: '900' },
  cartSummary: {
    backgroundColor: colors.card,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: 14,
    padding: 14,
    marginTop: 8,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginVertical: 5,
  },
  summaryValue: { color: colors.text, fontSize: 13 },
  summaryDivider: {
    height: 1,
    backgroundColor: colors.border,
    marginVertical: 9,
  },
  summaryTotalLabel: { color: colors.text, fontSize: 16, fontWeight: '900' },
  summaryTotal: { color: colors.gold, fontSize: 18, fontWeight: '900' },
  notificationCard: {
    flexDirection: 'row',
    backgroundColor: colors.card,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: 14,
    padding: 12,
    marginBottom: 10,
  },
  unreadNotification: { borderColor: colors.gold },
  notificationImage: {
    width: 52,
    height: 52,
    borderRadius: 10,
    backgroundColor: colors.raised,
  },
  notificationIcon: {
    width: 52,
    height: 52,
    borderRadius: 10,
    backgroundColor: colors.raised,
    alignItems: 'center',
    justifyContent: 'center',
  },
  notificationBody: { flex: 1, marginLeft: 11 },
  notificationTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  unreadDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.gold,
    marginLeft: 8,
  },
  notificationDate: { color: colors.muted, fontSize: 10, marginTop: 7 },
  brand: { flexDirection: 'row', alignItems: 'center', flex: 1 },
  brandImage: { width: 30, height: 30, borderRadius: 15, marginRight: 7 },
  brandFallback: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: colors.gold,
    color: '#18181B',
    textAlign: 'center',
    textAlignVertical: 'center',
    fontSize: 18,
    fontWeight: '900',
    marginRight: 7,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 0,
    paddingTop: 4,
    paddingBottom: 10,
    backgroundColor: colors.bg,
    zIndex: 10,
    elevation: 4,
  },
  logoRow: {
    fontSize: 22,
    fontWeight: '800',
    color: colors.gold,
    flexShrink: 1,
  },
  headerTitleRow: { color: colors.text, fontSize: 16, marginLeft: 8 },
  headerActions: { flexDirection: 'row', alignItems: 'center' },
  notificationButton: { minWidth: 48, minHeight: 48, marginLeft: 8, alignItems: 'center', justifyContent: 'center' },
  firstHeaderAction: { marginLeft: 0 },
  drawerContent: {
    flex: 1,
    backgroundColor: colors.card,
    paddingTop: 58,
    paddingHorizontal: 16,
  },
  drawerTitle: {
    color: colors.gold,
    fontSize: 18,
    fontWeight: '900',
    marginBottom: 22,
  },
  drawerItem: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomColor: colors.border,
    borderBottomWidth: 1,
    gap: 12,
  },
  drawerItemText: { color: colors.text, fontSize: 13, fontWeight: '700' },
  drawerLogout: { marginTop: 18, borderBottomWidth: 0 },
  profileContent: { paddingBottom: 32 },
  accountCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.card,
    borderColor: '#28282D',
    borderWidth: 1,
    borderRadius: 16,
    padding: 14,
    marginTop: 10,
  },
  avatar: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: colors.gold,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 11,
  },
  avatarText: { color: '#18181B', fontSize: 20, fontWeight: '900' },
  accountInfo: { flex: 1 },
  accountName: { color: colors.text, fontSize: 14, fontWeight: '800' },
  accountPhone: { color: colors.muted, fontSize: 11, marginTop: 4 },
  membershipCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    backgroundColor: colors.card,
    borderColor: '#28282D',
    borderWidth: 1,
    borderRadius: 14,
    padding: 14,
    marginTop: 14,
  },
  personalDetailsCard: { flexDirection: 'column' },
  profileDetailsHeader: { width: '100%', flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 16 },
  profileEditAction: { minHeight: 48, justifyContent: 'center' },
  profileEditText: { color: colors.gold, fontWeight: '700' },
  profileEyebrow: {
    color: colors.muted,
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 1,
    marginBottom: 6,
  },
  membershipTitle: { color: colors.text, fontSize: 13, fontWeight: '800' },
  membershipNote: { color: colors.muted, fontSize: 10, marginTop: 10 },
  manageText: { color: colors.gold, fontSize: 10, fontWeight: '800' },
  referralCard: {
    backgroundColor: colors.card,
    borderColor: '#28282D',
    borderWidth: 1,
    borderRadius: 16,
    padding: 14,
    marginTop: 14,
  },
  referralHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    marginBottom: 13,
  },
  referralTitle: { color: colors.text, fontSize: 13, fontWeight: '800' },
  referralTop: { flexDirection: 'row', gap: 10 },
  referralBox: {
    flex: 1,
    backgroundColor: '#0D0D0F',
    borderRadius: 10,
    padding: 12,
    minHeight: 105,
  },
  balanceText: { color: colors.gold, fontSize: 19, fontWeight: '900' },
  withdrawButton: {
    alignSelf: 'flex-start',
    backgroundColor: colors.gold,
    borderRadius: 7,
    paddingHorizontal: 10,
    paddingVertical: 7,
    marginTop: 12,
  },
  withdrawText: { color: '#18181B', fontSize: 9, fontWeight: '900' },
  withdrawalForm: {
    marginTop: 14,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  fieldLabel: {
    color: colors.muted,
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 1,
    marginTop: 14,
    marginBottom: 8,
    textTransform: 'uppercase',
  },
  paymentMethodRow: {
    flexDirection: 'row',
    gap: 8,
  },
  paymentMethodButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#0D0D0F',
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: 10,
    minHeight: 42,
    paddingHorizontal: 10,
  },
  paymentMethodButtonActive: {
    backgroundColor: '#30240E',
    borderColor: colors.gold,
  },
  paymentMethodText: {
    color: colors.text,
    fontSize: 10,
    fontWeight: '800',
  },
  uploadBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.card,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 12,
    marginTop: 8,
  },
  uploadBoxEmpty: { opacity: 0.8 },
  uploadButtonText: {
    color: colors.gold,
    fontSize: 10,
    fontWeight: '800',
  },
  uploadFileName: {
    color: colors.muted,
    fontSize: 10,
    marginLeft: 12,
    flexShrink: 1,
    textAlign: 'right',
  },
  helperText: {
    color: colors.muted,
    fontSize: 9,
    lineHeight: 14,
    marginTop: 10,
  },
  codeText: {
    color: colors.gold,
    backgroundColor: colors.raised,
    alignSelf: 'flex-start',
    borderRadius: 6,
    paddingHorizontal: 7,
    paddingVertical: 6,
    fontSize: 10,
    fontWeight: '800',
  },
  referralNote: {
    color: colors.muted,
    fontSize: 9,
    lineHeight: 13,
    marginTop: 8,
  },
  referralActions: {
    flexDirection: 'row',
    gap: 4,
    marginTop: 12,
    padding: 4,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.raised,
  },
  referralActionButton: {
    minHeight: 48,
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderRadius: 10,
    borderWidth: 0,
    paddingHorizontal: 7,
  },
  referralCopyButton: {
    backgroundColor: 'transparent',
  },
  referralShareButton: {
    backgroundColor: colors.gold,
  },
  referralActionButtonPressed: { opacity: 0.72 },
  referralActionText: { fontSize: 10, fontWeight: '900' },
  referralCopyText: { color: colors.text },
  referralShareText: { color: colors.bg },
  referralHistory: {
    flexDirection: 'row',
    gap: 10,
    borderTopColor: colors.border,
    borderTopWidth: 1,
    marginTop: 14,
    paddingTop: 14,
  },
  historyColumn: { flex: 1 },
  historyHeading: {
    color: colors.muted,
    fontSize: 9,
    fontWeight: '900',
    marginBottom: 8,
  },
  historyItem: {
    backgroundColor: '#0D0D0F',
    borderRadius: 8,
    padding: 9,
    marginBottom: 7,
  },
  incomeAmount: { color: colors.success, fontSize: 12, fontWeight: '900' },
  withdrawalAmount: { color: colors.text, fontSize: 12, fontWeight: '900' },
  historyDetail: { color: colors.text, fontSize: 9, marginTop: 5 },
  historyDate: { color: colors.muted, fontSize: 8, marginTop: 4 },
  historyEmpty: { color: colors.muted, fontSize: 10, lineHeight: 15 },
  profileTabs: {
    flexDirection: 'row',
    borderBottomColor: colors.border,
    borderBottomWidth: 1,
    marginTop: 18,
  },
  profileTab: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  profileTabActive: { borderBottomColor: colors.gold },
  profileTabText: { color: colors.muted, fontSize: 10, fontWeight: '700' },
  profileTabTextActive: { color: colors.gold },
  profileList: { marginTop: 12 },
  mediaCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.card,
    borderColor: '#28282D',
    borderWidth: 1,
    borderRadius: 12,
    padding: 10,
    marginBottom: 10,
  },
  mediaCardPressed: { opacity: 0.7 },
  orderDetailContent: { paddingBottom: 36 },
  detailHeader: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 12 },
  detailHeaderTitle: { color: colors.text, fontSize: 22, fontWeight: '800' },
  orderSummaryCard: { backgroundColor: colors.card, borderColor: colors.border, borderWidth: 1, borderRadius: 16, padding: 18, marginTop: 12, gap: 10 },
  orderDetailTotal: { color: colors.gold, fontSize: 28, fontWeight: '900' },
  orderLine: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.card, borderColor: colors.border, borderWidth: 1, borderRadius: 12, padding: 10, marginBottom: 10 },
  orderAddressCard: { backgroundColor: colors.card, borderColor: colors.border, borderWidth: 1, borderRadius: 16, padding: 18, marginTop: 18, gap: 8 },
  thumbWrap: {
    width: 54,
    height: 54,
    borderRadius: 8,
    overflow: 'hidden',
    backgroundColor: '#0D0D0F',
  },
  thumbImage: {
    width: '100%',
    height: '100%',
    borderRadius: 8,
  },
  thumbFallback: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#1B1B20',
  },
  mediaBody: {
    flex: 1,
    marginLeft: 10,
    justifyContent: 'center',
  },
  mediaTitle: {
    color: colors.text,
    fontSize: 12,
    fontWeight: '800',
    marginBottom: 4,
  },
  mediaMetaText: {
    color: colors.muted,
    fontSize: 9,
  },
  orderMeta: {
    alignItems: 'flex-end',
    justifyContent: 'center',
    marginLeft: 8,
  },
  orderStatusBadge: {
    color: colors.success,
    backgroundColor: 'rgba(34,197,94,0.12)',
    borderRadius: 8,
    paddingHorizontal: 6,
    paddingVertical: 3,
    fontSize: 7,
    fontWeight: '900',
    letterSpacing: 0.5,
    marginBottom: 6,
    overflow: 'hidden',
  },
  orderStatusPaid: { color: '#22c55e', backgroundColor: 'rgba(34,197,94,0.14)' },
  orderStatusFailed: { color: '#f87171', backgroundColor: 'rgba(239,68,68,0.14)' },
  orderStatusRefunded: { color: '#c084fc', backgroundColor: 'rgba(168,85,247,0.14)' },
  orderStatusPending: { color: '#fbbf24', backgroundColor: 'rgba(245,158,11,0.14)' },
  paymentStatusMessage: {
    color: colors.muted,
    fontSize: 11,
    fontWeight: '700',
    marginTop: 4,
    textAlign: 'center',
  },
  paymentStatusReason: {
    color: colors.muted,
    fontSize: 10,
    marginTop: 3,
    textAlign: 'center',
  },
  orderAmount: {
    color: colors.text,
    fontSize: 12,
    fontWeight: '800',
  },
  storeContent: { paddingBottom: 32 },
  storeTitleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    marginTop: 10,
    marginBottom: 18,
  },
  eyebrow: {
    color: colors.gold,
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1.5,
  },
  storeTitle: {
    color: colors.text,
    fontSize: 25,
    fontWeight: '800',
    marginTop: 3,
  },
  cartButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderColor: '#9A6500',
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  cartButtonText: { color: colors.gold, fontSize: 12, fontWeight: '800' },
  filterPanel: {
    backgroundColor: colors.card,
    borderColor: '#28282D',
    borderWidth: 1,
    borderRadius: 16,
    padding: 12,
    marginBottom: 14,
  },
  searchBox: {
    height: 42,
    flexDirection: 'row',
    alignItems: 'center',
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 10,
  },
  searchInput: {
    flex: 1,
    color: colors.text,
    fontSize: 13,
    paddingVertical: 0,
    marginLeft: 7,
  },
  filterRow: { gap: 8, paddingVertical: 10 },
  filterChip: {
    backgroundColor: colors.raised,
    borderRadius: 18,
    paddingHorizontal: 13,
    paddingVertical: 7,
  },
  filterChipActive: { backgroundColor: colors.gold },
  filterChipText: { color: colors.text, fontSize: 11, fontWeight: '700' },
  filterChipTextActive: { color: '#18181B' },
  featuredToggle: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  featuredToggleText: { color: colors.muted, fontSize: 12 },
  productGrid: { flexDirection: 'column' },
  storeCard: {
    width: '100%',
    backgroundColor: colors.card,
    borderColor: '#28282D',
    borderWidth: 1,
    borderRadius: 16,
    overflow: 'hidden',
    marginBottom: 16,
  },
  productImageWrap: {
    height: 300,
    backgroundColor: '#F5F5F5',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  productImage: { width: '100%', height: '100%', resizeMode: 'cover' },
  offerBadge: {
    position: 'absolute',
    top: 12,
    left: 12,
    color: '#18181B',
    backgroundColor: colors.gold,
    borderRadius: 9,
    paddingHorizontal: 10,
    paddingVertical: 7,
    fontSize: 11,
    fontWeight: '800',
  },
  productInfo: { padding: 14 },
  storeProductName: { color: colors.text, fontSize: 20, fontWeight: '800' },
  productDescription: {
    color: colors.muted,
    fontSize: 13,
    lineHeight: 19,
    marginTop: 7,
    minHeight: 57,
  },
  storePrice: {
    color: colors.gold,
    fontSize: 21,
    fontWeight: '900',
    marginTop: 10,
  },
  subscriptionLine: {
    color: colors.text,
    fontSize: 12,
    fontWeight: '700',
    marginTop: 6,
  },
  stockRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 13,
  },
  stockText: { color: colors.muted, fontSize: 12 },
  categoryLabel: { color: colors.muted, fontSize: 12, maxWidth: 130 },
  productActions: {
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: 14,
    paddingBottom: 14,
  },
  addButton: {
    flex: 1,
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: colors.gold,
    borderRadius: 11,
    paddingHorizontal: 8,
  },
  disabledButton: { opacity: 0.45 },
  addButtonText: { color: '#18181B', fontSize: 12, fontWeight: '900' },
  detailsButton: {
    minHeight: 44,
    justifyContent: 'center',
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: 11,
    paddingHorizontal: 15,
  },
  detailsButtonText: { color: colors.text, fontSize: 12, fontWeight: '800' },
  homeContent: { paddingBottom: 28 },
  loading: { alignItems: 'center', paddingVertical: 48, gap: 10 },
  liveHeading: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 18,
    marginBottom: 18,
  },
  liveDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#EF4444',
    marginRight: 8,
  },
  liveHeadingText: {
    color: colors.text,
    fontSize: 16,
    fontWeight: '800',
    textTransform: 'uppercase',
  },
  bannerRail: { marginTop: 8 },
  bannerCard: {
    width: 330,
    height: 190,
    marginRight: 14,
    overflow: 'hidden',
    borderRadius: 16,
    backgroundColor: colors.card,
  },
  bannerImage: { width: '100%', height: '100%' },
  bannerShade: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    padding: 16,
    backgroundColor: 'rgba(0,0,0,0.58)',
  },
  bannerTitle: { color: colors.text, fontSize: 17, fontWeight: '800' },
  bannerAction: {
    alignSelf: 'flex-start',
    color: '#18181B',
    backgroundColor: colors.gold,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
    marginTop: 8,
    fontSize: 12,
    fontWeight: '800',
  },
  chipRow: { gap: 8, paddingBottom: 4 },
  categoryChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.card,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: 20,
    padding: 7,
    paddingRight: 12,
    maxWidth: 220,
  },
  categoryChipActive: {
    borderColor: colors.gold,
    backgroundColor: colors.raised,
  },
  categoryImage: { width: 28, height: 28, borderRadius: 14, marginRight: 7 },
  categoryText: { color: colors.text, fontSize: 12, maxWidth: 165 },
  categoryTextActive: { color: colors.gold, fontWeight: '800' },
  liveGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  liveCard: {
    width: '48%',
    backgroundColor: colors.card,
    borderRadius: 14,
    paddingBottom: 12,
    marginBottom: 12,
    overflow: 'hidden',
  },
  liveImage: { width: '100%', height: 112, backgroundColor: colors.raised },
  liveBadge: {
    position: 'absolute',
    top: 8,
    left: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: '#DC2626',
    borderRadius: 5,
    paddingHorizontal: 6,
    paddingVertical: 4,
  },
  liveBadgeText: { color: colors.text, fontSize: 9, fontWeight: '800' },
  livePlay: {
    position: 'absolute',
    top: 42,
    left: '50%',
    marginLeft: -22,
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.gold,
    alignItems: 'center',
    justifyContent: 'center',
  },
  viewCount: {
    color: colors.muted,
    fontSize: 11,
    marginTop: 7,
    marginHorizontal: 10,
  },
  videoGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  featuredCard: {
    width: '48%',
    backgroundColor: colors.card,
    borderRadius: 14,
    paddingBottom: 12,
    marginBottom: 12,
    overflow: 'hidden',
  },
  featuredImage: { width: '100%', height: 112, backgroundColor: colors.raised },
  emptyPanel: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.card,
    borderRadius: 14,
    padding: 20,
    minHeight: 90,
  },
  screen: { flex: 1, backgroundColor: colors.bg, padding: 20 },
  stickyScreen: { paddingTop: 0 },
  center: {
    flex: 1,
    backgroundColor: colors.bg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  header: { paddingVertical: 12 },
  logo: { fontSize: 22, fontWeight: '800', color: colors.gold },
  authBrand: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 8,
  },
  authLogo: { width: 48, height: 48, borderRadius: 24, marginRight: 10 },
  authLogoFallback: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: colors.gold,
    color: colors.bg,
    fontSize: 30,
    fontWeight: '900',
    textAlign: 'center',
    textAlignVertical: 'center',
    marginRight: 10,
  },
  authBrandText: { color: colors.gold, fontSize: 24, fontWeight: '800', flex: 1 },
  headerTitle: { color: colors.text, fontSize: 16, marginTop: 8 },
  hero: { color: colors.text, fontSize: 30, fontWeight: '800', marginTop: 28 },
  subscriptionHero: { marginTop: 0 },
  subtitle: {
    color: colors.muted,
    fontSize: 16,
    lineHeight: 24,
    marginTop: 10,
  },
  section: {
    color: colors.text,
    fontSize: 20,
    fontWeight: '700',
    marginTop: 30,
    marginBottom: 14,
  },
  videoCard: {
    backgroundColor: colors.card,
    borderRadius: 16,
    width: 220,
    marginRight: 14,
    padding: 12,
  },
  thumb: { height: 120, borderRadius: 12, marginBottom: 10 },
  detailImage: { width: '100%', height: 220, borderRadius: 16, marginTop: 12 },
  cardTitle: { color: colors.text, fontWeight: '700', fontSize: 15 },
  empty: {
    color: colors.muted,
    textAlign: 'center',
    marginTop: 40,
    lineHeight: 24,
  },
  policy: { color: colors.muted, fontSize: 16, lineHeight: 27, marginTop: 20 },
  list: { paddingBottom: 30 },
  refreshEmptyContent: { flexGrow: 1, justifyContent: 'center' },
  product: {
    backgroundColor: colors.card,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: 16,
    padding: 18,
    marginBottom: 12,
  },
  price: { color: colors.gold, fontSize: 18, fontWeight: '800', marginTop: 8 },
  total: { color: colors.gold, fontSize: 20, fontWeight: '800', marginTop: 16 },
  row: { flexDirection: 'row', gap: 8 },
  muted: { color: colors.muted, marginTop: 5 },
  button: {
    backgroundColor: colors.gold,
    borderRadius: 14,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 20,
    paddingHorizontal: 16,
  },
  secondary: { backgroundColor: colors.raised },
  buttonText: { color: '#18181B', fontWeight: '800' },
  buttonSpinner: { marginRight: 8 },
  successMessage: { color: colors.success, fontSize: 13, textAlign: 'center', marginTop: 14 },
  input: {
    backgroundColor: colors.card,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: 12,
    color: colors.text,
    padding: 14,
    marginTop: 14,
  },
  passwordField: {
    position: 'relative',
    marginTop: 14,
  },
  passwordInput: {
    backgroundColor: colors.card,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: 12,
    color: colors.text,
    padding: 14,
    paddingRight: 52,
  },
  passwordToggle: {
    position: 'absolute',
    right: 8,
    top: 0,
    bottom: 0,
    width: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  multiline: { minHeight: 120, textAlignVertical: 'top' },
  error: { color: '#EF4444', marginTop: 14 },
  link: { color: colors.gold, textAlign: 'center', marginTop: 20 },
});

export default App;
