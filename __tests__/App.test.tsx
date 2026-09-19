/**
 * @format
 */

import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import App from '../App';
import * as Keychain from 'react-native-keychain';

jest.mock('react-native-keychain', () => ({
  getGenericPassword: jest.fn(() => Promise.resolve(null)),
  setGenericPassword: jest.fn(() => Promise.resolve()),
  resetGenericPassword: jest.fn(() => Promise.resolve()),
}));

test('renders correctly', async () => {
  await ReactTestRenderer.act(() => {
    ReactTestRenderer.create(<App />);
  });
});

test('renders even when keychain lookup fails', async () => {
  (Keychain.getGenericPassword as jest.Mock).mockRejectedValueOnce(
    new Error('Keychain unavailable'),
  );

  let root: ReactTestRenderer.ReactTestRenderer | undefined;
  await ReactTestRenderer.act(async () => {
    root = ReactTestRenderer.create(<App />);
    await Promise.resolve();
  });

  expect(root).toBeTruthy();
});
