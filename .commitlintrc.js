module.exports = {
  extends: [
    '@commitlint/config-conventional'
  ],
  plugins: [
    {
      rules: {
        // semantic-release uses the angular preset (.releaserc), which
        // ignores `!` in the header. Without a BREAKING CHANGE footer a
        // breaking commit ships as a minor or patch release.
        'breaking-header-needs-footer': ({ header, raw }) => {
          const hasBang = /^[\w-]+(\([^)]*\))?!:/.test(header ?? '');
          const hasFooter = /^BREAKING CHANGE:/m.test(raw ?? '');
          return [
            !hasBang || hasFooter,
            'a header with "!" needs a line that starts with "BREAKING CHANGE:". semantic-release ignores the "!", so without that line this breaking change ships as a non-major release.'
          ];
        }
      }
    }
  ],
  rules: {
    'body-max-line-length': [0, 'always'],
    'footer-max-line-length': [0, 'always'],
    'breaking-header-needs-footer': [2, 'always']
  }
};
