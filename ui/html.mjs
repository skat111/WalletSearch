import React from 'react';
import htm from 'htm';
import { Box, Text } from 'ink';

const tags = { Box, Text };

function createElement(type, props, ...children) {
  if (type === null || type === '') {
    return React.createElement(React.Fragment, props, ...children);
  }
  if (typeof type === 'string' && Object.hasOwn(tags, type)) {
    return React.createElement(tags[type], props, ...children);
  }
  return React.createElement(type, props, ...children);
}

export const html = htm.bind(createElement);
export default html;
