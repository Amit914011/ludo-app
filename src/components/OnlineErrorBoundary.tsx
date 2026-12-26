import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SOCKET_BASE_URL } from '../services/api';

type Props = {
  children: React.ReactNode;
  accessToken?: string | null;
  screenName?: string;
  onReconnect?: () => void;
  onBackToHome: () => void;
};

type State = {
  hasError: boolean;
  errorMessage: string;
};

export default class OnlineErrorBoundary extends React.Component<Props, State> {
  state: State = {
    hasError: false,
    errorMessage: '',
  };

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      errorMessage: error?.message || 'Unexpected online error.',
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    const { accessToken, screenName = 'OnlineScreen' } = this.props;
    if (!accessToken) return;
    fetch(`${SOCKET_BASE_URL}/api/v1/client-errors`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify({
        screen: screenName,
        message: String(error?.message || 'OnlineError').slice(0, 300),
        stack: String(info?.componentStack || '').slice(0, 1000),
      }),
    }).catch(() => {});
  }

  handleReconnect = () => {
    this.setState({ hasError: false, errorMessage: '' });
    this.props.onReconnect?.();
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <View style={styles.root} testID="online-error-boundary">
        <View style={styles.card}>
          <Text style={styles.title}>CONNECTION INTERRUPTED</Text>
          <Text style={styles.body}>
            {this.state.errorMessage ||
              'Something went wrong in the online view. Your match is safe on the server.'}
          </Text>
          <View style={styles.row}>
            <TouchableOpacity
              accessibilityLabel="Reconnect"
              testID="boundary-reconnect-btn"
              style={styles.goldBtn}
              onPress={this.handleReconnect}
            >
              <Text style={styles.goldText}>RECONNECT</Text>
            </TouchableOpacity>
            <TouchableOpacity
              accessibilityLabel="Back to Home"
              testID="boundary-home-btn"
              style={styles.dimBtn}
              onPress={this.props.onBackToHome}
            >
              <Text style={styles.dimText}>BACK TO HOME</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    );
  }
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#071E54',
    justifyContent: 'center',
    padding: 20,
  },
  card: {
    backgroundColor: '#0B2B78',
    borderWidth: 2,
    borderColor: '#FFC21A',
    borderRadius: 14,
    padding: 18,
    gap: 12,
  },
  title: {
    color: '#FFC21A',
    fontWeight: '900',
    fontSize: 17,
    textAlign: 'center',
  },
  body: {
    color: '#E2E8F0',
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 19,
  },
  row: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 6,
  },
  goldBtn: {
    flex: 1,
    backgroundColor: '#FFC21A',
    borderRadius: 9,
    paddingVertical: 11,
    alignItems: 'center',
  },
  goldText: {
    color: '#071E54',
    fontWeight: '900',
    fontSize: 12,
  },
  dimBtn: {
    flex: 1,
    backgroundColor: '#1E3A8A',
    borderRadius: 9,
    paddingVertical: 11,
    alignItems: 'center',
  },
  dimText: {
    color: '#E2E8F0',
    fontWeight: '800',
    fontSize: 12,
  },
});
