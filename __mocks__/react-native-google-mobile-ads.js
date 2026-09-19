const React = require('react');
const { View } = require('react-native');

const BannerAd = props => React.createElement(View, props);

module.exports = {
    __esModule: true,
    default: jest.fn(() => ({ initialize: jest.fn(() => Promise.resolve()) })),
    BannerAd,
    BannerAdSize: { BANNER: 'BANNER' },
    TestIds: { BANNER: 'test-banner' },
};