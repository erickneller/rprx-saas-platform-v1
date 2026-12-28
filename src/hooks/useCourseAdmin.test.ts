import { describe, expect, it } from 'vitest';
import { courseAssetPath } from './useCourseAdmin';

describe('removing a course attachment', () => {
  it('deletes the stored file of an uploaded attachment', () => {
    expect(courseAssetPath({ kind: 'file', file_path: 'files/l1/1-guide.pdf' })).toBe('files/l1/1-guide.pdf');
  });

  it('deletes nothing for links and missing rows', () => {
    expect(courseAssetPath({ kind: 'link', file_path: null })).toBeNull();
    expect(courseAssetPath({ kind: 'book_call', file_path: 'files/x' })).toBeNull();
    expect(courseAssetPath(null)).toBeNull();
  });
});
