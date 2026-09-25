const React = require('react');

const createDrawerNavigator = () => ({
  Navigator: ({ children }) => React.createElement(React.Fragment, null, children),
  Screen: ({ children }) =>
    typeof children === 'function'
      ? children({ navigation: { openDrawer: jest.fn(), closeDrawer: jest.fn() } })
      : children,
});

module.exports = { createDrawerNavigator };
