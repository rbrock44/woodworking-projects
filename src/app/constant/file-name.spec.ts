import { safeFileName, uniqueNames } from './file-name';

describe('file names', () => {
  it('should keep a name readable and drop what a file name cannot hold', () => {
    expect(safeFileName('The Smith Family', 'x')).toBe('The Smith Family');
    expect(safeFileName(' Mom / Dad: "2026"? ', 'x')).toBe('Mom Dad 2026');
    expect(safeFileName('José & Zoë 🎄', 'x')).toBe('José & Zoë 🎄');
    expect(safeFileName('../Jr.', 'x')).toBe('Jr');
    expect(safeFileName('???', 'x')).toBe('x');
  });

  it('should number repeats, whatever their case, without landing on a name already there', () => {
    expect(uniqueNames(['Mom', 'mom', 'Dad', 'Mom'])).toEqual(['Mom', 'mom (2)', 'Dad', 'Mom (3)']);
    expect(uniqueNames(['Mom (2)', 'Mom', 'Mom'])).toEqual(['Mom (2)', 'Mom', 'Mom (3)']);
  });
});
