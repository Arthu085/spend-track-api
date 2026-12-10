import { buildHeader } from '../build-header';

describe('buildHeader', () => {
  it('places the project name beside the title and the issue box', () => {
    const title = { text: 'title' };
    const issueBox = { text: 'issue box' };

    expect(buildHeader('My Project', title, issueBox)).toEqual([
      expect.objectContaining({
        columns: [
          expect.objectContaining({
            text: 'My Project',
            fontSize: 9,
            color: '#595959',
          }),
        ],
      }),
      title,
      issueBox,
    ]);
  });
});
