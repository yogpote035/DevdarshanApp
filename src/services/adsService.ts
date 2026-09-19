import mobileAds, {BannerAd, BannerAdSize} from 'react-native-google-mobile-ads';
import {ads} from '../config/ads';

export const initializeAds = () => mobileAds().initialize();
export const testBannerId = ads.bannerId;
export {BannerAd, BannerAdSize};
