"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useSignUp } from "@clerk/nextjs";
import {
  Button,
  Card,
  FieldError,
  Input,
  Label,
  Separator,
  TextField,
} from "@heroui/react";
import { FaApple, FaGoogle } from "react-icons/fa";
import toast from "react-hot-toast";
import { ArcmonoLogo } from "@/components/client/arcmono-logo";
import { useAuthMode } from "@/components/client/auth-context";

export default function SignUpPage() {
  const { authEnabled } = useAuthMode();
  const router = useRouter();

  useEffect(() => {
    if (!authEnabled) {
      router.replace("/app/speech-synthesis/text-to-speech");
    }
  }, [authEnabled, router]);

  if (!authEnabled) return null;
  return <ClerkSignUpForm />;
}

function ClerkSignUpForm() {
  const { signUp, errors, fetchStatus } = useSignUp();
  const router = useRouter();

  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [pendingVerification, setPendingVerification] = useState(false);

  const isLoading = fetchStatus === "fetching";

  const finalizeSignUp = async () => {
    await signUp.finalize({
      navigate: async ({ session, decorateUrl }) => {
        if (session?.currentTask) {
          toast.error("Additional account setup is required.");
          return;
        }
        const url = decorateUrl("/app/speech-synthesis/text-to-speech");
        if (url.startsWith("http")) {
          window.location.href = url;
        } else {
          router.push(url);
        }
      },
    });
  };

  const handleOAuth = async (strategy: "oauth_google" | "oauth_apple") => {
    const { error } = await signUp.sso({
      strategy,
      redirectUrl: "/app/speech-synthesis/text-to-speech",
      redirectCallbackUrl: "/sso-callback",
    });
    if (error) {
      toast.error(error.longMessage || error.message || "OAuth sign-up failed");
    }
  };

  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password) return;

    const { error } = await signUp.password({
      emailAddress: email.trim(),
      password,
      ...(firstName.trim() ? { firstName: firstName.trim() } : {}),
      ...(lastName.trim() ? { lastName: lastName.trim() } : {}),
    });

    if (error) {
      toast.error(error.longMessage || error.message || "Sign up failed");
      return;
    }

    if (signUp.status === "complete") {
      await finalizeSignUp();
      return;
    }

    const { error: sendErr } = await signUp.verifications.sendEmailCode();
    if (sendErr) {
      toast.error(
        sendErr.longMessage || sendErr.message || "Failed to send code",
      );
      return;
    }

    setPendingVerification(true);
    toast.success("Verification code sent to your email.");
  };

  const handleVerifyEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim()) return;

    const { error } = await signUp.verifications.verifyEmailCode({
      code: code.trim(),
    });

    if (error) {
      toast.error(error.longMessage || error.message || "Invalid code");
      return;
    }

    if (signUp.status === "complete") {
      await finalizeSignUp();
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-gray-50 px-4 py-12">
      <Card className="w-full max-w-[400px] border border-gray-200 bg-white p-6 shadow-sm">
        <Card.Header className="flex flex-col items-center gap-1 pb-4 text-center">
          <div className="mb-2 flex h-11 w-11 items-center justify-center rounded-xl border border-gray-200 bg-white">
            <ArcmonoLogo className="h-7 w-7" />
          </div>
          <Card.Title className="text-xl font-semibold tracking-tight text-gray-900">
            {pendingVerification ? "Verify your email" : "Create your account"}
          </Card.Title>
          <Card.Description className="text-sm text-gray-500">
            {pendingVerification
              ? `We sent a 6-digit code to ${email}`
              : "Get started with Arcmono Voice Studio."}
          </Card.Description>
        </Card.Header>

        <Card.Content className="flex flex-col gap-4">
          {pendingVerification ? (
            <form
              onSubmit={handleVerifyEmail}
              className="flex flex-col gap-4"
            >
              <TextField
                name="code"
                value={code}
                onChange={setCode}
                isInvalid={!!errors?.fields?.code}
              >
                <Label className="text-xs font-medium text-gray-700">
                  Verification code
                </Label>
                <Input
                  placeholder="123456"
                  variant="secondary"
                  className="w-full"
                />
                {errors?.fields?.code && (
                  <FieldError>{errors.fields.code.message}</FieldError>
                )}
              </TextField>

              <Button
                type="submit"
                isPending={isLoading}
                isDisabled={isLoading || !code.trim()}
                className="w-full bg-black text-white hover:bg-gray-800"
              >
                Verify Email
              </Button>

              <Button
                type="button"
                variant="ghost"
                size="sm"
                isDisabled={isLoading}
                onPress={async () => {
                  await signUp.verifications.sendEmailCode();
                  toast.success("New code sent.");
                }}
              >
                Resend code
              </Button>
            </form>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-2.5">
                <Button
                  type="button"
                  variant="outline"
                  isDisabled={isLoading}
                  onPress={() => handleOAuth("oauth_apple")}
                  className="w-full border-gray-200 bg-white text-gray-800 hover:bg-gray-50"
                >
                  <FaApple className="h-4 w-4" />
                  Apple
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  isDisabled={isLoading}
                  onPress={() => handleOAuth("oauth_google")}
                  className="w-full border-gray-200 bg-white text-gray-800 hover:bg-gray-50"
                >
                  <FaGoogle className="h-3.5 w-3.5" />
                  Google
                </Button>
              </div>

              <div className="flex items-center gap-3">
                <Separator className="flex-1" />
                <span className="text-xs text-gray-400">or</span>
                <Separator className="flex-1" />
              </div>

              <form onSubmit={handleSignUp} className="flex flex-col gap-3.5">
                <div className="grid grid-cols-2 gap-2.5">
                  <TextField
                    name="firstName"
                    value={firstName}
                    onChange={setFirstName}
                  >
                    <Label className="text-xs font-medium text-gray-700">
                      First name
                    </Label>
                    <Input
                      placeholder="Alex"
                      variant="secondary"
                      className="w-full"
                    />
                  </TextField>

                  <TextField
                    name="lastName"
                    value={lastName}
                    onChange={setLastName}
                  >
                    <Label className="text-xs font-medium text-gray-700">
                      Last name
                    </Label>
                    <Input
                      placeholder="Morgan"
                      variant="secondary"
                      className="w-full"
                    />
                  </TextField>
                </div>

                <TextField
                  name="email"
                  type="email"
                  value={email}
                  onChange={setEmail}
                  isInvalid={!!errors?.fields?.emailAddress}
                >
                  <Label className="text-xs font-medium text-gray-700">
                    Email address
                  </Label>
                  <Input
                    placeholder="you@example.com"
                    variant="secondary"
                    className="w-full"
                  />
                  {errors?.fields?.emailAddress && (
                    <FieldError>
                      {errors.fields.emailAddress.message}
                    </FieldError>
                  )}
                </TextField>

                <TextField
                  name="password"
                  type="password"
                  value={password}
                  onChange={setPassword}
                  isInvalid={!!errors?.fields?.password}
                >
                  <Label className="text-xs font-medium text-gray-700">
                    Password
                  </Label>
                  <Input
                    placeholder="Create a password"
                    variant="secondary"
                    className="w-full"
                  />
                  {errors?.fields?.password && (
                    <FieldError>{errors.fields.password.message}</FieldError>
                  )}
                </TextField>

                {/* Required by Clerk for bot protection on custom sign-up */}
                <div id="clerk-captcha" />

                <Button
                  type="submit"
                  isPending={isLoading}
                  isDisabled={isLoading || !email.trim() || !password}
                  className="mt-1 w-full bg-black text-white hover:bg-gray-800"
                >
                  Create Account
                </Button>
              </form>
            </>
          )}
        </Card.Content>

        <Card.Footer className="flex justify-center pt-4">
          <p className="text-xs text-gray-500">
            Already have an account?{" "}
            <Link
              href="/sign-in"
              className="font-medium text-gray-900 underline-offset-4 hover:underline"
            >
              Sign in
            </Link>
          </p>
        </Card.Footer>
      </Card>
    </div>
  );
}
