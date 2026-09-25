import mobileAds, {
  AdEventType,
  BannerAd,
  BannerAdSize,
  InterstitialAd,
  RewardedAd,
  RewardedAdEventType,
} from 'react-native-google-mobile-ads';
import {ads} from '../config/ads';

export const initializeAds = () => mobileAds().initialize();
export const testBannerId = ads.bannerId;
export const showInterstitial = () => new Promise<boolean>(resolve => {
  const ad = InterstitialAd.createForAdRequest(ads.interstitialId);
  let settled = false;
  const finish = (shown: boolean) => {
    if (settled) return;
    settled = true;
    clearTimeout(timeout);
    cleanLoaded(); cleanClosed(); cleanError();
    resolve(shown);
  };
  const cleanLoaded = ad.addAdEventListener(AdEventType.LOADED, () => ad.show());
  const cleanClosed = ad.addAdEventListener(AdEventType.CLOSED, () => finish(true));
  const cleanError = ad.addAdEventListener(AdEventType.ERROR, () => finish(false));
  const timeout = setTimeout(() => finish(false), 10000);
  ad.load();
});
export const showRewarded = () => new Promise<boolean>(resolve => {
  const ad = RewardedAd.createForAdRequest(ads.rewardedId);
  let earned = false;
  const cleanLoaded = ad.addAdEventListener(RewardedAdEventType.LOADED, () => ad.show());
  const cleanEarned = ad.addAdEventListener(RewardedAdEventType.EARNED_REWARD, () => { earned = true; });
  const cleanClosed = ad.addAdEventListener(AdEventType.CLOSED, () => {
    cleanLoaded(); cleanEarned(); cleanClosed(); cleanError(); resolve(earned);
  });
  const cleanError = ad.addAdEventListener(AdEventType.ERROR, () => {
    cleanLoaded(); cleanEarned(); cleanClosed(); cleanError(); resolve(false);
  });
  ad.load();
});
export {BannerAd, BannerAdSize};
