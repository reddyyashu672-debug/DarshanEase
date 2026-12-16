const { body } = require('express-validator');

const aiChatValidator = [
  body('message')
    .optional({ values: 'falsy' })
    .isString()
    .withMessage('Message must be a text string')
    .trim()
    .isLength({ min: 1, max: 1000 })
    .withMessage('Message must be between 1 and 1000 characters'),
  body('messages')
    .optional()
    .isArray({ min: 1, max: 12 })
    .withMessage('Conversation history must be an array of 1 to 12 messages'),
  body('messages.*.role')
    .optional()
    .isIn(['user', 'assistant'])
    .withMessage('Each message role must be user or assistant'),
  body('messages.*.content')
    .optional()
    .isString()
    .withMessage('Each message content must be text')
    .trim()
    .isLength({ min: 1, max: 1000 })
    .withMessage('Each message must be between 1 and 1000 characters'),
  body().custom((value) => {
    const hasSingleMessage =
      typeof value?.message === 'string' && value.message.trim().length > 0;
    const msgList = Array.isArray(value?.messages) ? value.messages : [];
    const lastUserMsg = msgList.length > 0 ? msgList[msgList.length - 1] : null;
    const hasValidMessages =
      msgList.length > 0 &&
      lastUserMsg?.role === 'user' &&
      typeof lastUserMsg?.content === 'string' &&
      lastUserMsg.content.trim().length > 0;

    if (!hasSingleMessage && !hasValidMessages) {
      throw new Error('Please provide a valid user message for the AI Assistant.');
    }
    return true;
  }),
];

module.exports = { aiChatValidator };
