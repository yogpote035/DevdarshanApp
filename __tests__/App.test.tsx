/**
 * @format
 */

import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import App, { Profile } from '../App';
import * as Keychain from 'react-native-keychain';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { authApi, contentApi, orderApi, userApi } from '../src/api/client';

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

test('shows UPI QR withdrawal option when the form is open', async () => {
  let root: ReactTestRenderer.ReactTestRenderer | undefined;
  const Stack = createNativeStackNavigator();
  jest.spyOn(authApi, 'profile').mockResolvedValue({ data: { user: { full_name: 'Tester' } } } as any);
  jest.spyOn(contentApi, 'settings').mockResolvedValue({ data: { settings: {} } } as any);
  jest.spyOn(userApi, 'commissions').mockResolvedValue({ data: { balance: 100, commissions: [] } } as any);
  jest.spyOn(userApi, 'history').mockResolvedValue({ data: { history: [] } } as any);
  jest.spyOn(userApi, 'favorites').mockResolvedValue({ data: { favorites: [] } } as any);
  jest.spyOn(orderApi, 'list').mockResolvedValue({ data: { orders: [] } } as any);

  await ReactTestRenderer.act(async () => {
    root = ReactTestRenderer.create(
      <NavigationContainer>
        <Stack.Navigator>
          <Stack.Screen name="Profile">
            {({ navigation }) => (
              <Profile
                onLogout={jest.fn()}
                navigation={navigation}
                drawerNavigation={{ openDrawer: jest.fn() }}
              />
            )}
          </Stack.Screen>
        </Stack.Navigator>
      </NavigationContainer>,
    );
    await Promise.resolve();
  });

  const openWithdraw = root!.root.findAllByProps({ accessibilityLabel: 'Withdraw Cash' })[0];

  if (openWithdraw) {
    await ReactTestRenderer.act(() => {
      openWithdraw.props.onPress();
    });

    const labels = root!.root.findAllByType(require('react-native').Text);
    expect(labels.some(node => node.props.children === 'UPI QR Code')).toBe(true);
    await ReactTestRenderer.act(async () => { root!.unmount(); });
  } else {
    throw new Error('Withdraw Cash button was not rendered');
  }
  jest.restoreAllMocks();
});
