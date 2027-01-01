import { Component, type ReactNode } from 'react';
import { Link } from '../app/router.tsx';

/** Một trang hỏng chỉ hỏng trang đó: thanh điều hướng và các trang khác vẫn dùng được. */
export class Guard extends Component<{ children: ReactNode }, { message: string | null }> {
  override state = { message: null as string | null };

  static getDerivedStateFromError(error: unknown) {
    return { message: (error as Error)?.message || String(error) };
  }

  override render() {
    if (this.state.message === null) return this.props.children;
    return (
      <div className="page stack" role="alert">
        <h1>Trang này gặp lỗi</h1>
        <p className="lede">Từ của bạn vẫn còn nguyên trên máy. Tải lại trang thường là xong.</p>
        <div className="row">
          <button type="button" className="btn btn-main" onClick={() => location.reload()}>
            Tải lại
          </button>
          <Link to="/" className="btn">
            Về trang Hôm nay
          </Link>
        </div>
        <p className="origin">Nếu vẫn lỗi, gửi kèm dòng này khi báo: {this.state.message}</p>
      </div>
    );
  }
}
