/**
 * 共用 Tailwind CSS 配置
 * Apple HIG 風格 — Light Mode
 */
tailwind.config = {
    theme: {
        extend: {
            fontFamily: {
                sans: ['-apple-system', 'BlinkMacSystemFont', 'SF Pro Text', 'PingFang TC', 'Noto Sans TC', 'Helvetica Neue', 'sans-serif'],
                mono: ['SF Mono', 'DM Mono', 'Consolas', 'monospace'],
            },
            colors: {
                // Apple 語義背景
                cream: {
                    50: '#FFFFFF',
                    100: '#F2F2F7',
                    200: '#E5E5EA',
                },
                charcoal: {
                    DEFAULT: '#1C1C1E',
                    light: '#3C3C43',
                },
                amber: {
                    DEFAULT: '#007AFF',
                    hover: '#0066D6',
                    light: 'rgba(0, 122, 255, 0.1)',
                },
                indigo: {
                    DEFAULT: '#5856D6',
                    hover: '#6E6CD8',
                },
                // 向後相容 warm 色階
                warm: {
                    100: '#FFFFFF',
                    200: '#F2F2F7',
                    400: '#D1D1D6',
                    500: '#8E8E93',
                    600: '#636366',
                    700: '#48484A',
                    900: '#1C1C1E',
                },
                // Apple 系統色
                primary: {
                    50: 'rgba(0, 122, 255, 0.05)',
                    100: 'rgba(0, 122, 255, 0.1)',
                    200: 'rgba(0, 122, 255, 0.2)',
                    500: '#007AFF',
                    600: '#007AFF',
                    700: '#0066D6',
                },
            },
            borderRadius: {
                'sm': '8px',
                'md': '12px',
                'lg': '16px',
                'xl': '20px',
            }
        }
    }
};
