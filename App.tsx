/**
 * Sample React Native App
 * https://github.com/facebook/react-native
 *
 * @format
 */

import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Image,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  ToastAndroid,
  View,
} from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { NavigationContainer, useNavigation } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import MaterialIcons from 'react-native-vector-icons/MaterialIcons';
import { WebView } from 'react-native-webview';
import * as Keychain from 'react-native-keychain';
import {
  API_BASE_URL,
  authApi,
  contentApi,
  shopApi,
  orderApi,
  subscriptionApi,
  setUnauthorizedHandler,
  userApi,
} from './src/api/client';
import { payForOrder, payForSubscription } from './src/services/paymentService';
import {
  BannerAd,
  BannerAdSize,
  testBannerId,
  initializeAds,
} from './src/services/adsService';

const colors = {
  bg: '#09090B',
  card: '#18181B',
  raised: '#52525B',
  gold: '#F59E0B',
  text: '#F9FAFB',
  muted: '#A1A1AA',
  border: '#3F3F46',
  success: '#22C55E',
};
const Stack = createNativeStackNavigator();
const Tabs = createBottomTabNavigator();
const toast = (message: string) =>
  ToastAndroid.show(message, ToastAndroid.SHORT);
const Button = ({
  title,
  onPress,
  secondary = false,
  loading = false,
}: any) => (
  <Pressable
    accessibilityRole="button"
    disabled={loading}
    onPress={onPress}
    style={[
      styles.button,
      secondary && styles.secondary,
      loading && styles.disabledButton,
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
const Header = ({ title: _title }: any) => {
  const navigation = useNavigation<any>();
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
    <View style={styles.headerRow}>
      <View style={styles.brand}>
        {branding.logo ? (
          <Image
            source={{ uri: mediaUrl(branding.logo) }}
            style={styles.brandImage}
          />
        ) : (
          <Text style={styles.brandFallback}>ॐ</Text>
        )}
        <Text numberOfLines={1} style={styles.logoRow}>
          {siteName}
        </Text>
      </View>
      <View style={styles.headerActions}>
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
        <Image
          source={{ uri: mediaUrl(branding.logo) }}
          style={styles.authLogo}
        />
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
  const required = ['full_name', 'phone', 'address', 'city', 'state', 'postal_code'];
  const missing = required.find(field => !String(fields[field] || '').trim());
  if (missing) return `Enter your ${missing.replace('_', ' ')}.`;
  const name = String(fields.full_name).trim();
  const phone = String(fields.phone).replace(/[\s-]/g, '');
  const address = String(fields.address).trim();
  if (name.length < 2 || name.length > 80 || !/[A-Za-z\u00C0-\uFFFF]/.test(name))
    return 'Full name must be 2 to 80 characters and include a letter.';
  if (!/^(?:\+91)?[6-9]\d{9}$/.test(phone))
    return 'Enter a valid 10-digit Indian mobile number.';
  if (address.length < 10 || address.length > 300)
    return 'Full address must be 10 to 300 characters.';
  if (!/^\d{6}$/.test(String(fields.postal_code).trim()))
    return 'Pincode must be exactly 6 digits.';
  return '';
};
const apiErrorMessage = (error: any, fallback: string) => {
  const response = error?.response?.data;
  return response?.message || response?.errors?.[0]?.msg || fallback;
};
const AdBanner = () => {
  const [showAd, setShowAd] = useState(false);
  useEffect(() => {
    subscriptionApi.current().then(response => {
      const subscription = response.data?.subscription;
      const status = String(subscription?.status || '').toLowerCase();
      setShowAd(!subscription || ['active', 'authenticated', 'created'].indexOf(status) === -1);
    }).catch(() => setShowAd(true));
  }, []);
  if (!showAd) return null;
  return <View style={styles.adBanner}><BannerAd unitId={testBannerId} size={BannerAdSize.BANNER} /></View>;
};
const Home = ({ navigation }: any) => {
  const [feed, setFeed] = useState<any>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<number | null>(null);
  const loadFeed = () => {
    setLoading(true);
    setError('');
    contentApi
      .home()
      .then(r => setFeed(r.data || {}))
      .catch(() => setError('Unable to load the devotional feed.'))
      .finally(() => setLoading(false));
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
  const openVideo = (item: any) =>
    navigation.navigate('Video', { id: item.id });
  const openBanner = (banner: any) => {
    const match = String(banner.link || '').match(/video\/(\d+)/);
    if (match) navigation.navigate('Video', { id: match[1] });
  };
  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.homeContent}
      showsVerticalScrollIndicator={false}
    >
      <Header />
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
                  <Image
                    source={{ uri: mediaUrl(banner.image) }}
                    style={styles.bannerImage}
                  />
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
                      <Image
                        source={{ uri: mediaUrl(category.image) }}
                        style={styles.categoryImage}
                      />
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
                  <Image
                    source={{
                      uri: mediaUrl(item.thumbnail || item.thumbnail_url),
                    }}
                    style={styles.liveImage}
                  />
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
                    <Image
                      source={{
                        uri: mediaUrl(item.thumbnail || item.thumbnail_url),
                      }}
                      style={styles.featuredImage}
                    />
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
                  <Image
                    source={{
                      uri: mediaUrl(item.thumbnail || item.thumbnail_url),
                    }}
                    style={styles.featuredImage}
                  />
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
    </ScrollView>
  );
};
const LiveScreen = ({ navigation }: any) => {
  const [streams, setStreams] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const loadStreams = () => {
    setLoading(true);
    setError('');
    contentApi
      .videos({ type: 'live' })
      .then(r => {
        const videos = Array.isArray(r.data?.videos)
          ? r.data.videos
          : Array.isArray(r.data)
            ? r.data
            : [];
        setStreams(videos.filter((item: any) => Number(item.is_live) === 1));
      })
      .catch(() => setError('Unable to load live channels.'))
      .finally(() => setLoading(false));
  };
  useEffect(() => {
    loadStreams();
  }, []);
  return (
    <ScrollView
      style={styles.screen}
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
              onPress={() => navigation.navigate('Video', { id: item.id })}
              style={styles.liveCard}
            >
              <Image
                source={{ uri: mediaUrl(item.thumbnail || item.thumbnail_url) }}
                style={styles.liveImage}
              />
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
    </ScrollView>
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
  useEffect(() => {
    if (!videoId) {
      setError('Video ID is missing.');
      return;
    }
    setVideo(undefined);
    setError('');
    Promise.all([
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
      .catch(() => setError('Unable to load this darshan.'));
  }, [videoId]);
  const thumbnail = mediaUrl(video?.thumbnail || video?.thumbnail_url);
  const play = () => {
    if (!video?.embed_url && !video?.youtube_id && !video?.youtube_url) {
      toast('Video link is unavailable');
      return;
    }
    setPlaying(true);
  };
  const youtubeId = video?.youtube_id;
  const youtubeUrlId = String(video?.youtube_url || '').match(
    /(?:youtube\.com\/(?:watch\?v=|embed\/)|youtu\.be\/)([^?&/]+)/i,
  )?.[1];
  const resolvedYoutubeId = youtubeId || youtubeUrlId;
  const playerUrl = resolvedYoutubeId
    ? `https://www.youtube.com/embed/${resolvedYoutubeId}?autoplay=1&mute=0&controls=0&modestbranding=1&rel=0&playsinline=1&iv_load_policy=3&origin=https%3A%2F%2Fdevdarshanlive.com`
    : video?.embed_url || '';
  const playerSource = resolvedYoutubeId
    ? {
      html: `<html><head><meta name="viewport" content="width=device-width, initial-scale=1.0" /><style>html,body,iframe{margin:0;width:100%;height:100%;border:0;background:#000;overflow:hidden;}</style></head><body><iframe src="${playerUrl}" allow="autoplay; encrypted-media; picture-in-picture" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe></body></html>`,
      baseUrl: 'https://devdarshanlive.com/',
    }
    : { uri: playerUrl };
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
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.videoContent}
      showsVerticalScrollIndicator={false}
    >
      <Header />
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
          <Pressable onPress={!playing ? play : undefined} style={styles.playerFrame}>
            {playing ? <WebView source={playerSource} style={styles.playerImage} javaScriptEnabled domStorageEnabled thirdPartyCookiesEnabled allowsFullscreenVideo mediaPlaybackRequiresUserAction={false} allowsInlineMediaPlayback originWhitelist={['*']} onShouldStartLoadWithRequest={request => request.url.includes('/embed/') || request.url === 'about:blank'} onError={() => toast('This live stream cannot play inside the app')} /> : thumbnail && (
              <Image source={{ uri: thumbnail }} style={styles.playerImage} />
            )}
            {!playing && <><View style={styles.playerShade} /><View style={styles.playCircle}><MaterialIcons name="play-arrow" size={42} color={colors.text} /></View></>}
            <View style={styles.playerLive}>
              <MaterialIcons name="radio" size={13} color={colors.text} />
              <Text style={styles.playerLiveText}>
                {Number(video.is_live) === 1 ? 'LIVE' : 'WATCH'}
              </Text>
            </View>
          </Pressable>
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
                  <Image
                    source={{
                      uri: mediaUrl(item.thumbnail || item.thumbnail_url),
                    }}
                    style={styles.relatedImage}
                  />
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
        </>
      )}
    </ScrollView>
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
      <Text style={styles.policyDate}>Effective Date: June 29, 2026</Text>
      <Text style={styles.policyIntro}>Welcome to DevDarshanLive. By accessing or using our platform at https://devdarshanlive.com, you agree to comply with and be bound by these Terms & Conditions.</Text>
      {[
        ['1. Our Service', 'DevDarshanLive provides online access to devotional live streaming content and temple broadcasts. Users may purchase Premium Subscription plans to enjoy an ad-free viewing experience, priority bandwidth speeds during high-demand Aarti times, and other premium features.'],
        ['2. Account Responsibility', 'If you register an account, you are solely responsible for maintaining account and password confidentiality, providing accurate, complete, and current information, and protecting your credentials from unauthorized access.'],
        ['3. Subscriptions', 'Premium subscriptions are billed in advance according to the selected validity plan. Subscription benefits, including ad removal, begin immediately after payment confirmation. Access remains active until the subscription validity period expires or is cancelled.'],
        ['4. Acceptable Use', 'Users must not share account credentials, redistribute, record, download, or re-broadcast premium content without permission; attempt to hack, exploit, or disrupt platform systems; or use automated scripts, spiders, or scrapers to access the service. Violations may result in immediate suspension or permanent account termination.'],
        ['5. Intellectual Property', 'All videos, streams, logo assets, designs, templates, trademarks, graphics, and server structures belong to DevDarshanLive or their respective content partners and temples. Unauthorized reproduction, modification, translation, or distribution is prohibited.'],
        ['6. Service Availability', 'Temporary downtime may occur due to maintenance, technical errors, local internet disruptions, power shortages, or third-party stream interruptions. We do not guarantee uninterrupted availability of all temple feeds at all hours.'],
        ['7. Limitation of Liability', 'DevDarshanLive and its operators shall not be liable for indirect, incidental, special, or consequential damages resulting from the use of, or inability to use, our online devotional streaming services.'],
        ['8. Changes', 'We reserve the right to modify these Terms & Conditions at any time without notice. Continued use of the service indicates acceptance of the revised terms.'],
      ].map(([heading, body]) => <View key={heading} style={styles.policySection}><Text style={styles.policyHeading}>{heading}</Text><Text style={styles.policyText}>{body}</Text></View>)}
      <View style={styles.policyContact}><Text style={styles.policyHeading}>Queries?</Text><Text style={styles.policyText}>Email Support: support@devdarshanlive.com</Text></View>
    </> : title === 'Privacy Policy' ? <>
      <Text style={styles.policyHero}>Privacy Policy</Text>
      <Text style={styles.policyDate}>Effective Date: June 29, 2026</Text>
      <Text style={styles.policyIntro}>Welcome to DevDarshanLive ("we", "our", or "us"). Your privacy is extremely important to us. This Privacy Policy explains how we collect, use, and protect your information when you use our platform at https://devdarshanlive.com/.</Text>
      {[
        ['1. Information We Collect', 'We may collect the following information from you to provide and improve our services:\n\n- Full Name\n- Email Address\n- Mobile Number\n- Billing Information & Payment Receipts\n- Subscription Details\n- Device Information (Operating System, browser type)\n- IP Address\n- Website Usage Analytics'],
        ['2. How We Use Your Information', 'We use the collected information for purposes including:\n\n- Creating and managing your user account\n- Processing subscription payments and validating credentials\n- Providing high-quality, ad-free premium streaming feeds\n- Improving website and stream performance metrics\n- Sending critical service notifications and account updates\n- Responding to customer support requests and queries\n- Preventing fraudulent transactions and unauthorized platform usage'],
        ['3. Payment Information', 'Payments are securely processed through trusted third-party payment gateways (e.g. Razorpay). We do not store or collect your debit card, credit card, UPI PIN, or net banking credentials on our servers. All transaction data is handled under strict PCI-DSS compliance by our payment partners.'],
        ['4. Local Authentication Storage', 'We store a signed authentication token in your browser\'s local storage to:\n\n- Keep you securely logged into your account\n- Remember your viewing preferences and settings\n\nSigning out removes the stored token from this browser. Clearing site data also signs you out.'],
        ['5. Data Security', 'We implement industry-standard technical and organizational security measures to secure your personal information against unauthorized access, modification, exposure, or loss. However, please be aware that no method of transmission over the internet is 100% secure.'],
        ['6. Third-Party Services', 'We utilize third-party vendors for payment processing, stream optimization, cloud hosting, and support ticketing. These providers have access to your data only to perform specified tasks on our behalf and are bound by their own privacy terms.'],
        ['7. Your Rights', 'Depending on your location, you may have the following rights regarding your personal data:\n\n- Accessing the data we hold about you\n- Requesting corrections to inaccurate data\n- Requesting account and data deletion (subject to legal obligations)\n- Contacting us with any privacy concerns'],
        ['8. Changes to this Policy', 'We reserve the right to update this Privacy Policy at any time. Any changes will be posted on this page with an updated effective date. Continued use of our platform constitutes agreement to the updated terms.'],
      ].map(([heading, body]) => <View key={heading} style={styles.policySection}><Text style={styles.policyHeading}>{heading}</Text><Text style={styles.policyText}>{body}</Text></View>)}
      <View style={styles.policyContact}><Text style={styles.policyHeading}>Contact Us</Text><Text style={styles.policyText}>Website: https://devdarshanlive.com/\nEmail Support: support@devdarshanlive.com</Text></View>
    </> : title === 'Shipping & Delivery' ? <>
      <Text style={styles.policyHero}>Shipping & Delivery</Text>
      <Text style={styles.policyDate}>Effective Date: June 29, 2026</Text>
      <Text style={styles.policyIntro}>Welcome to DevDarshanLive. Please find details regarding the delivery of our services below.</Text>
      {[
        ['1. No Physical Shipping', 'DevDarshanLive offers digital subscription services only. We do not sell or ship physical products, temple offerings (Prasad), or physical materials. Consequently, no courier, logistics, storage, or physical shipping services are involved in our operations.'],
        ['2. Digital Delivery Method', 'Upon successful completion of payment through our payment gateway partners, your Premium Membership account will generally be activated automatically within a few minutes. In rare cases of payment gateway verification delays, digital activation may take up to 24 hours. Once activated, you can enjoy premium ad-free daily devotional streams instantly by logging into your account.'],
        ['3. Delivery Charges', 'There are zero shipping or delivery charges associated with any premium subscription tier on DevDarshanLive, as all items are delivered electronically.'],
        ['4. Activation Assistance', 'If your premium benefits are not active after 30 minutes of a successful transaction, please contact us immediately with your transaction receipt, registered phone number, and full name.'],
      ].map(([heading, body]) => <View key={heading} style={styles.policySection}><Text style={styles.policyHeading}>{heading}</Text><Text style={styles.policyText}>{body}</Text></View>)}
      <View style={styles.policyContact}><Text style={styles.policyHeading}>Need help?</Text><Text style={styles.policyText}>Email Support: support@devdarshanlive.com</Text></View>
    </> : title === 'Refund & Cancellation' ? <>
      <Text style={styles.policyHero}>Refund & Cancellation</Text>
      <Text style={styles.policyDate}>Effective Date: June 29, 2026</Text>
      <Text style={styles.policyIntro}>Thank you for subscribing to DevDarshanLive. Since our platform delivers digital subscription services and grants instant access to premium ad-free live streaming, the following policy applies.</Text>
      {[
        ['1. Refund Policy', 'Once a subscription payment has been successfully completed and premium access has been activated, the payment is generally non-refundable.'],
        ['Exceptional circumstances', 'We will only consider refund requests in exceptional circumstances, which include: Duplicate payment transactions for the same plan within the same billing period; Technical failures during verification resulting in double charges; Failure to grant premium privileges despite successful payment verification due to a system issue.'],
        ['Refund review', 'Refund approvals are made solely at the discretion of DevDarshanLive after review and verification of our payment logs. Approved refunds will be processed back to the original payment source within 5-7 business days.'],
        ['2. Cancellation Policy', 'Users can choose to cancel future recurring subscriptions (if applicable) at any time. You can request cancellation through: Your account settings page (Manage membership); Contacting our billing support directly via email. Cancellation stops future billing charges but does not issue a refund for the current billing period. You will retain premium, ad-free benefits until your current subscription validity period expires.'],
        ['3. Failed Payments', 'If a payment fails during subscription renewal or purchase, premium features will be suspended. Premium access will be restored immediately once billing succeeds.'],
      ].map(([heading, body]) => <View key={heading} style={styles.policySection}><Text style={styles.policyHeading}>{heading}</Text><Text style={styles.policyText}>{body}</Text></View>)}
      <View style={styles.policyContact}><Text style={styles.policyHeading}>Request Support</Text><Text style={styles.policyText}>Email: support@devdarshanlive.com</Text></View>
    </> : <Text style={styles.policy}>{`Please review the latest ${title} for Dev Darshan Live. This screen is intentionally scrollable and will use the published policy content supplied by the service in the next content-sync pass.`}</Text>}
  </ScrollView>
);
const PrivacyScreen = () => <Policy title="Privacy Policy" />;
const TermsScreen = () => <Policy title="Terms and Conditions" />;
const ShippingScreen = () => <Policy title="Shipping & Delivery" />;
const RefundScreen = () => <Policy title="Refund & Cancellation" />;
const ProfileTab = ({ onLogout, navigation }: any) => (
  <Profile onLogout={onLogout} navigation={navigation} />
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
  useEffect(() => {
    Promise.all([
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
      .catch(() => setError('Unable to load products right now.'))
      .finally(() => setLoading(false));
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
    <ScrollView
      style={styles.screen}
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
                      <Image
                        source={{ uri: mediaUrl(item.image || item.imageUrl) }}
                        style={styles.productImage}
                      />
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
    </ScrollView>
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
        {product.image || product.imageUrl ? <Image source={{ uri: mediaUrl(product.image || product.imageUrl) }} style={styles.productDetailImage} /> : null}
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
        <View style={styles.emptyPanel}>
          <Text style={styles.empty}>{error}</Text>
          <Button title="Try again" onPress={load} />
        </View>
      ) : (
        <>
          <FlatList
            data={items}
            keyExtractor={(x: any) => String(x.id)}
            contentContainerStyle={styles.list}
            renderItem={({ item }: any) => (
              <View style={styles.cartItem}>
                <Image
                  source={{ uri: mediaUrl(item.product?.image) }}
                  style={styles.cartImage}
                />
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
  const [fields, setFields] = useState({
    full_name: '',
    phone: '',
    address: '',
    city: '',
    state: '',
    postal_code: '',
  });
  const [preview, setPreview] = useState<any>();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    orderApi
      .preview()
      .then(r => setPreview(r.data))
      .catch(() => setError('Unable to load checkout preview.'));
  }, []);
  const pay = async () => {
    const validationError = validateDeliveryFields(fields);
    if (validationError) {
      setError(validationError);
      return;
    }
    setLoading(true);
    setError('');
    try {
      const checkoutPayload = {
        paymentMode: 'one_time',
        shipping: {
          name: fields.full_name,
          mobile: fields.phone,
          address: fields.address,
          city: fields.city,
          state: fields.state,
          pincode: fields.postal_code,
          country: 'India',
        },
      };
      const [orderResponse, profileResponse] = await Promise.all([
        orderApi.create(checkoutPayload),
        authApi.profile(),
      ]);
      await payForOrder(
        orderResponse.data,
        profileResponse.data?.user || profileResponse.data,
      );
      toast('Payment successful');
      navigation.navigate('Main');
    } catch (e: any) {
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
      toast(cancelled ? 'Payment cancelled' : 'Payment failed');
    } finally {
      setLoading(false);
    }
  };
  return (
    <ScrollView style={styles.screen}>
      <Header title="Checkout" />
      <Text style={styles.subtitle}>Your payment is secured by Razorpay.</Text>
      {Object.entries(fields).map(([key, value]) => (
        <TextInput
          key={key}
          placeholder={`${key.replace('_', ' ')} *`}
          placeholderTextColor={colors.muted}
          value={value}
          onChangeText={nextValue =>
            setFields(current => ({ ...current, [key]: nextValue }))
          }
          keyboardType={
            key === 'phone'
              ? 'phone-pad'
              : key === 'postal_code'
                ? 'numeric'
                : 'default'
          }
          style={styles.input}
        />
      ))}
      <Text style={styles.total}>
        Payable: ₹
        {preview?.total || preview?.grandTotal || preview?.subtotal || '—'}
      </Text>
      <Button
        title="Pay securely with Razorpay"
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
  const load = () => {
    setLoading(true);
    setError('');
    userApi
      .notifications()
      .then(r =>
        setItems(
          Array.isArray(r.data?.notifications) ? r.data.notifications : [],
        ),
      )
      .catch(() => setError('Unable to load notifications.'))
      .finally(() => setLoading(false));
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
          <Image
            source={{ uri: mediaUrl(notification.image) }}
            style={styles.notificationImage}
          />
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
            {notification.created_at
              ? new Date(notification.created_at).toLocaleDateString()
              : ''}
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
        <View style={styles.emptyPanel}>
          <Text style={styles.empty}>{error}</Text>
          <Button title="Try again" onPress={load} />
        </View>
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
const Subscription = () => {
  const [sub, setSub] = useState<any>(null);
  const [plans, setPlans] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [paying, setPaying] = useState<number | null>(null);
  const [error, setError] = useState('');
  const load = () => {
    setLoading(true);
    setError('');
    Promise.all([subscriptionApi.current(), subscriptionApi.plans()])
      .then(([currentResponse, plansResponse]) => {
        setSub(currentResponse.data?.subscription || null);
        setPlans(
          Array.isArray(plansResponse.data?.plans)
            ? plansResponse.data.plans
            : [],
        );
      })
      .catch(() => setError('Unable to load subscription plans.'))
      .finally(() => setLoading(false));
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
  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.profileContent}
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
          <Header />
          <Text style={styles.hero}>
            {sub ? 'Premium active' : 'Go premium'}
          </Text>
          <Text style={styles.subtitle}>
            {sub
              ? `Status: ${sub.status || 'active'}${sub.end_date ? ` · Expires ${sub.end_date}` : ''
              }`
              : 'Unlock premium devotional content with secure Razorpay subscription billing.'}
          </Text>
          {error && <Text style={styles.error}>{error}</Text>}
          <View style={styles.planList}>
            {plans
              .filter(plan => Number(plan.price) > 0)
              .map(plan => (
                <View key={String(plan.id)} style={styles.planCard}>
                  <Text style={styles.planName}>{plan.plan_name}</Text>
                  <Text style={styles.planPrice}>
                    ₹{Number(plan.price).toFixed(2)}
                  </Text>
                  <Text style={styles.planDescription}>
                    {plan.description ||
                      `${plan.duration_days || 30} days premium access.`}
                  </Text>
                  <Button
                    title="Subscribe with Razorpay"
                    loading={paying === plan.id}
                    onPress={() => subscribe(plan)}
                  />
                </View>
              ))}
          </View>
          <Button title="Refresh status" secondary onPress={load} />
        </>
      )}
    </ScrollView>
  );
};
const Profile = ({ onLogout, navigation }: any) => {
  const [user, setUser] = useState<any>(null);
  const [commission, setCommission] = useState<any>({});
  const [orders, setOrders] = useState<any[]>([]);
  const [history, setHistory] = useState<any[]>([]);
  const [favorites, setFavorites] = useState<any[]>([]);
  const [activeSection, setActiveSection] = useState('orders');
  const [error, setError] = useState('');
  const [withdrawalAmount, setWithdrawalAmount] = useState('');
  const [withdrawalDetails, setWithdrawalDetails] = useState({
    bank_name: '',
    account_number: '',
    ifsc_code: '',
    account_holder_name: '',
  });
  const [withdrawalOpen, setWithdrawalOpen] = useState(false);
  const [withdrawalLoading, setWithdrawalLoading] = useState(false);
  const loadProfile = () => {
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
          setOrders(ordersResponse.data?.orders || ordersResponse.data || []);
          setHistory(
            historyResponse.data?.history || historyResponse.data || [],
          );
          setFavorites(
            favoritesResponse.data?.favorites || favoritesResponse.data || [],
          );
        },
      )
      .catch(() => setError('Unable to load your profile data.'));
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
    if (Object.values(withdrawalDetails).some(value => !value.trim())) {
      toast('Enter all bank details');
      return;
    }
    const payload = new FormData();
    payload.append('amount', String(amount));
    payload.append('payment_method', 'bank_details');
    Object.entries(withdrawalDetails).forEach(([key, value]) => payload.append(key, value));
    setWithdrawalLoading(true);
    try {
      await userApi.createWithdrawal(payload);
      toast('Withdrawal request submitted');
      setWithdrawalAmount('');
      setWithdrawalDetails({ bank_name: '', account_number: '', ifsc_code: '', account_holder_name: '' });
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
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.profileContent}
      showsVerticalScrollIndicator={false}
    >
      <Header />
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
      <View style={styles.membershipCard}>
        <View>
          <Text style={styles.profileEyebrow}>MEMBERSHIP TIER</Text>
          <Text style={styles.membershipTitle}>
            {user?.subscription?.plan_name || user?.membership || 'Free Member'}
          </Text>
          <Text style={styles.membershipNote}>
            {user?.subscription
              ? `Your subscription is active. Expiration: ${user.subscription.end_date || '—'
              }`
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
            <Pressable onPress={() => setWithdrawalOpen(value => !value)} style={styles.withdrawButton}>
              <Text style={styles.withdrawText}>Withdraw Cash ↗</Text>
            </Pressable>
          </View>
          <View style={styles.referralBox}>
            <Text style={styles.profileEyebrow}>YOUR REFERRAL CODE</Text>
            <Text style={styles.codeText}>{referralCode}</Text>
            <Text style={styles.referralNote}>
              Share this code with friends and earn cash commission.
            </Text>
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
                    {item.created_at || 'Recently received'}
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
                    {item.created_at || 'Recently requested'}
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
          {Object.keys(withdrawalDetails).map(key => <TextInput key={key} placeholder={key.replace(/_/g, ' ')} placeholderTextColor={colors.muted} value={withdrawalDetails[key as keyof typeof withdrawalDetails]} onChangeText={value => setWithdrawalDetails(current => ({ ...current, [key]: value }))} style={styles.input} />)}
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
          sectionItems.slice(0, 8).map((item: any, index: number) => (
            <View key={String(item.id || index)} style={styles.orderCard}>
              <View>
                <Text style={styles.orderTitle}>
                  {activeSection === 'orders'
                    ? `Order #${item.order_number || item.id || '—'}`
                    : item.title ||
                    item.video?.title ||
                    item.product?.name ||
                    'Saved devotional item'}
                </Text>
                <Text style={styles.orderDate}>
                  {item.created_at || item.date || 'Recently updated'}
                </Text>
              </View>
              {activeSection === 'orders' && (
                <View style={styles.orderRight}>
                  <Text style={styles.orderStatus}>
                    {item.status || 'PENDING'}
                  </Text>
                  <Text style={styles.orderAmount}>
                    ₹{item.total || item.grand_total || '0.00'}
                  </Text>
                </View>
              )}
            </View>
          ))
        ) : (
          <View style={styles.emptyPanel}>
            <Text style={styles.empty}>No {activeSection} yet.</Text>
          </View>
        )}
      </View>
      <Button
        title="Notifications"
        onPress={() => navigation.navigate('Notifications')}
      />
      <Button
        title="Subscription"
        onPress={() => navigation.navigate('Subscription')}
      />
      <Button
        title="Privacy Policy"
        secondary
        onPress={() => navigation.navigate('Privacy')}
      />
      <Button
        title="Shipping & Delivery"
        secondary
        onPress={() => navigation.navigate('Shipping')}
      />
      <Button
        title="Refund & Cancellation"
        secondary
        onPress={() => navigation.navigate('Refund')}
      />
      <Button
        title="Terms and Conditions"
        secondary
        onPress={() => navigation.navigate('Terms')}
      />
      <Button title="Logout" secondary onPress={onLogout} />
    </ScrollView>
  );
};
const Register = ({ onLogin, goBack }: any) => {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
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
    if (!name.trim() || !phone.trim() || !password || !confirm) {
      setError('Full name, phone, password, and confirmation are required.');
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
      const r = await authApi.register(name, phone, password, confirm);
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
  const [phone, setPhone] = useState('');
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [passwordVisible, setPasswordVisible] = useState(false);
  const [confirmVisible, setConfirmVisible] = useState(false);
  const [sent, setSent] = useState(false);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const requestCode = async () => {
    setLoading(true);
    try {
      const response = await authApi.forgotPassword(phone);
      setMessage(response.data?.message || 'If the number exists, a reset code has been sent.');
      setSent(true);
    } catch (e: any) {
      setMessage(apiErrorMessage(e, 'Unable to send reset code.'));
    } finally {
      setLoading(false);
    }
  };
  const resetPassword = async () => {
    setLoading(true);
    try {
      const response = await authApi.resetPassword({ phone, code, password, confirm_password: confirm });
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
        placeholder="Phone"
        placeholderTextColor={colors.muted}
        value={phone}
        onChangeText={setPhone}
        style={styles.input}
        keyboardType="phone-pad"
        autoComplete="tel"
        textContentType="telephoneNumber"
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
  const [phone, setPhone] = useState('');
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
    if (!phone.trim() || !password) {
      setError('Mobile number and password are required.');
      return;
    }
    if (!/^\d{10}$/.test(phone.replace(/\D/g, ''))) {
      setError('Enter a valid 10-digit mobile number.');
      return;
    }
    setLoading(true);
    try {
      const r = await authApi.login(phone, password);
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
        placeholder="Phone"
        placeholderTextColor={colors.muted}
        value={phone}
        onChangeText={setPhone}
        style={styles.input}
        keyboardType="phone-pad"
        autoComplete="tel"
        textContentType="telephoneNumber"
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
function Main({ onLogout, navigation }: any) {
  const tabIcons: any = {
    Home: 'home',
    Live: 'live-tv',
    Products: 'shopping-bag',
    Cart: 'shopping-cart',
    Profile: 'person',
  };
  return (
    <Tabs.Navigator
      screenOptions={({ route }: any) => ({
        headerShown: false,
        tabBarStyle: {
          backgroundColor: colors.card,
          borderTopColor: colors.border,
        },
        tabBarActiveTintColor: colors.gold,
        tabBarInactiveTintColor: colors.muted,
        tabBarIcon: ({ color, size }: any) => (
          <MaterialIcons
            name={tabIcons[route.name]}
            size={size}
            color={color}
          />
        ),
      })}
    >
      <Tabs.Screen name="Home" component={Home} />
      <Tabs.Screen name="Live" component={LiveScreen} />
      <Tabs.Screen name="Products" component={Products} />
      <Tabs.Screen name="Cart" component={Cart} />
      <Tabs.Screen name="Profile">
        {() => <ProfileTab onLogout={onLogout} navigation={navigation} />}
      </Tabs.Screen>
    </Tabs.Navigator>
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
function AppContent() {
  const [ready, setReady] = useState(false);
  const [authenticated, setAuthenticated] = useState(false);
  useEffect(() => {
    initializeAds().catch(() => { });
    Keychain.getGenericPassword()
      .then(c => setAuthenticated(!!c))
      .catch(() => setAuthenticated(false))
      .finally(() => setReady(true));
  }, []);
  useEffect(
    () => setUnauthorizedHandler(() => {
      setAuthenticated(false);
      toast('Your session expired. Please sign in again.');
    }),
    [],
  );
  if (!ready)
    return (
      <View style={styles.center}>
        <ActivityIndicator color={colors.gold} />
      </View>
    );
  return (
    <NavigationContainer>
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
    <SafeAreaProvider>
      <StatusBar barStyle="light-content" />
      <AppContent />
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  policyContent: { paddingBottom: 36 }, policyHero: { color: colors.text, fontSize: 28, fontWeight: '900', textAlign: 'center', marginTop: 28 }, policyDate: { color: colors.gold, fontSize: 12, fontWeight: '800', textAlign: 'center', marginTop: 7 }, policyIntro: { color: colors.muted, fontSize: 14, lineHeight: 22, marginTop: 24 }, policySection: { borderTopColor: colors.border, borderTopWidth: 1, paddingTop: 16, marginTop: 18 }, policyHeading: { color: colors.gold, fontSize: 16, fontWeight: '900', marginBottom: 8 }, policyText: { color: colors.muted, fontSize: 14, lineHeight: 22 }, policyContact: { backgroundColor: colors.card, borderColor: colors.border, borderWidth: 1, borderRadius: 14, padding: 16, marginTop: 24 },
  adBanner: { alignItems: 'center', minHeight: 52, marginVertical: 8, overflow: 'hidden' },
  videoContent: { paddingBottom: 32 },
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
    paddingVertical: 12,
  },
  logoRow: {
    fontSize: 22,
    fontWeight: '800',
    color: colors.gold,
    flexShrink: 1,
  },
  headerTitleRow: { color: colors.text, fontSize: 16, marginLeft: 8 },
  headerActions: { flexDirection: 'row', alignItems: 'center' },
  notificationButton: { padding: 4, marginLeft: 8 },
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
  orderCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    backgroundColor: colors.card,
    borderColor: '#28282D',
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    marginBottom: 8,
  },
  orderTitle: { color: colors.text, fontSize: 11, fontWeight: '800' },
  orderDate: { color: colors.muted, fontSize: 9, marginTop: 5 },
  orderRight: { alignItems: 'flex-end' },
  orderStatus: {
    color: colors.gold,
    backgroundColor: '#30240E',
    borderRadius: 8,
    paddingHorizontal: 7,
    paddingVertical: 4,
    fontSize: 8,
    fontWeight: '900',
  },
  orderAmount: {
    color: colors.gold,
    fontSize: 12,
    fontWeight: '900',
    marginTop: 7,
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
