import { describe, expect, it } from 'vitest';
import { migrateFile } from './transforms';

const ts = (source: string) => migrateFile('/app/form.spec.ts', source);

describe('v3 migration: templates in tests', () => {
  it('rewrites the template passed to render() of Testing Library', () => {
    expect(
      ts(`import { render } from '@testing-library/angular';
await render(\`<form scVestForm [formShape]="shape"></form>\`, { imports: [] });
`)
    ).toEqual({
      content: `import { render } from '@testing-library/angular';
await render(\`<form ngxVestForm [formContract]="shape"></form>\`, { imports: [] });
`,
      notes: [],
    });
  });

  it('rewrites the template passed to overrideTemplate()', () => {
    expect(
      ts(
        `TestBed.overrideTemplate(HostComponent, '<sc-control-wrapper></sc-control-wrapper>');\n`
      ).content
    ).toBe(
      `TestBed.overrideTemplate(HostComponent, '<ngx-control-wrapper></ngx-control-wrapper>');\n`
    );
  });

  it('leaves another render() alone and lists the v2 names in it', () => {
    const source = `import { NgxVestForms } from 'ngx-vest-forms';
render('<form scVestForm [formShape]="shape"></form>');
const form = fixture.debugElement.query(By.css('[scControlWrapper]'));
`;

    expect(ts(source)).toEqual({
      content: source,
      notes: [
        { line: 2, message: '[formShape] is removed: bind [formContract].' },
        {
          line: 2,
          message:
            'The sc names are removed: use ngxVestForm, ngxControlWrapper or ngxFormGroupWrapper.',
        },
        {
          line: 3,
          message:
            'The sc names are removed: use ngxVestForm, ngxControlWrapper or ngxFormGroupWrapper.',
        },
      ],
    });
  });
});
